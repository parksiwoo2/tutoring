import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  NotFoundException,
  OnApplicationBootstrap,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createHash, randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { Database, CurrentUser } from './database';
import { AudioStore, inspectAudio } from './audio-store';
import { trackUrl } from './library.controller';

const fields = `r.id,client_id AS "clientRecordingId",song_id AS "songId",s.title AS "songTitle",r.mode,instrument AS "instrumentName",recorded_at AS "recordedAt",created_at AS "createdAt",duration_ms AS "durationMs",e.status AS "evaluationStatus",e.score`;
const joined =
  ' FROM recordings r JOIN songs s ON s.id=r.song_id JOIN evaluations e ON e.recording_id=r.id WHERE r.user_id=$1 ';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function value(body: Record<string, unknown>, key: string) {
  const v = body[key];
  if (typeof v !== 'string' || !v.trim() || v.length > 250)
    throw new BadRequestException(key + ' 값이 필요합니다.');
  return v.trim();
}
function integer(
  body: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
) {
  const raw = value(body, key),
    n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < min || n > max)
    throw new BadRequestException(key + ' 범위를 확인하세요.');
  return n;
}
@Controller('api/recordings')
export class RecordingsController implements OnApplicationBootstrap {
  constructor(
    private db: Database,
    private user: CurrentUser,
    private files: AudioStore,
  ) {}
  async onApplicationBootstrap() {
    await this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(291011)');
      for (const id of await this.files.keys()) {
        if (
          uuid.test(id) &&
          !(await tx.query('SELECT id FROM recordings WHERE id=$1', [id]))
            .rowCount
        )
          await this.files.remove(id);
      }
    });
  }
  @Get() @Header('Cache-Control', 'private, no-store') async list() {
    return {
      items: await this.db.rows(
        'SELECT ' +
          fields +
          joined +
          ' ORDER BY recorded_at DESC,created_at DESC,r.id DESC',
        [await this.user.id()],
      ),
    };
  }
  @Get(':id') @Header('Cache-Control', 'private, no-store') async detail(
    @Param('id') id: string,
  ) {
    if (!uuid.test(id)) throw new NotFoundException();
    const [row] = await this.db.rows<{
      songId: string;
      backingTrackVersion: string;
    }>(
      'SELECT ' +
        fields +
        ',version AS "backingTrackVersion",offset_ms AS "mrStartOffsetMs",e.feedback' +
        joined +
        ' AND r.id=$2',
      [await this.user.id(), id],
    );
    if (!row) throw new NotFoundException();
    return {
      ...row,
      audioUrl: '/api/recordings/' + id + '/audio',
      backingTrackUrl: trackUrl(row.songId, row.backingTrackVersion),
    };
  }
  @Get(':id/audio') async audio(@Param('id') id: string, @Res() res: Response) {
    if (!uuid.test(id)) throw new NotFoundException();
    const [r] = await this.db.rows<{ mime: string }>(
      'SELECT mime FROM recordings WHERE user_id=$1 AND id=$2',
      [await this.user.id(), id],
    );
    if (!r) throw new NotFoundException();
    res.set({ 'Content-Type': r.mime, 'Cache-Control': 'private, no-store' });
    this.files.send(id, res);
  }
  @Post()
  @UseInterceptors(
    FileInterceptor('audio', {
      limits: {
        fileSize: 32 * 1024 * 1024,
        files: 1,
        fields: 9,
        fieldSize: 1024,
      },
    }),
  )
  async save(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, unknown>,
  ) {
    const owner = await this.user.id();
    if (!file?.size) throw new BadRequestException('녹음 파일이 필요합니다.');
    const client = value(body, 'clientRecordingId'),
      song = value(body, 'songId'),
      version = value(body, 'backingTrackVersion'),
      mode = value(body, 'mode');
    if (!['vocal', 'instrument'].includes(mode))
      throw new BadRequestException('연습 모드 오류');
    const instrument =
      mode === 'instrument' ? value(body, 'instrumentName') : null;
    const time = value(body, 'recordedAt');
    if (
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(
        time,
      ) ||
      !Number.isFinite(Date.parse(time))
    )
      throw new BadRequestException('시간대가 포함된 recordedAt이 필요합니다.');
    const recorded = new Date(time).toISOString(),
      duration = integer(body, 'durationMs', 1, 4 * 3600000),
      offset = integer(body, 'mrStartOffsetMs', 0, duration);
    const mime = await inspectAudio(file.buffer, duration);
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          song,
          version,
          mode,
          instrument,
          recorded,
          duration,
          offset,
        ]),
      )
      .update(file.buffer)
      .digest('hex');
    const id = randomUUID();
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock_shared(291011)');
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        JSON.stringify([owner, client]),
      ]);
      const [old] = (
        await tx.query<{ id: string; fingerprint: string }>(
          'SELECT id,fingerprint FROM recordings WHERE user_id=$1 AND client_id=$2',
          [owner, client],
        )
      ).rows;
      if (old) {
        if (old.fingerprint !== fingerprint)
          throw new ConflictException(
            '같은 키에 다른 녹음이 등록되어 있습니다.',
          );
        if (!(await this.files.exists(old.id)))
          await this.files.put(old.id, file.buffer);
        return { id: old.id, clientRecordingId: client };
      }
      if (
        !(
          await tx.query(
            'SELECT 1 FROM tracks WHERE song_id=$1 AND version=$2',
            [song, version],
          )
        ).rowCount
      )
        throw new BadRequestException('곡 또는 MR 버전이 없습니다.');
      await tx.query(
        'INSERT INTO recordings(id,user_id,client_id,song_id,version,mode,instrument,recorded_at,duration_ms,offset_ms,mime,fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
        [
          id,
          owner,
          client,
          song,
          version,
          mode,
          instrument,
          recorded,
          duration,
          offset,
          mime,
          fingerprint,
        ],
      );
      await tx.query('INSERT INTO evaluations(recording_id) VALUES($1)', [id]);
      try {
        await this.files.put(id, file.buffer);
      } catch (error) {
        await this.files.remove(id);
        throw error;
      }
      return { id, clientRecordingId: client };
    });
  }
}
