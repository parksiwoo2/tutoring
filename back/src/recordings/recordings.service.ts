import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UsersService } from '../users/users.service';
import { Recording } from './entities/recording.entity';
import { Evaluation } from './entities/evaluation.entity';
import { Track } from '../songs/entities/track.entity';
import { CreateRecordingDto } from './dto/create-recording.dto';
import { trackUrl } from '../songs/track-url';
import { createHash, randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { AudioStore, inspectAudio } from './audio-store';
const fields = `r.id,client_id AS "clientRecordingId",song_id AS "songId",s.title AS "songTitle",r.mode,instrument AS "instrumentName",recorded_at AS "recordedAt",created_at AS "createdAt",duration_ms AS "durationMs",e.status AS "evaluationStatus",e.score`;
const joined =
  ' FROM recordings r JOIN songs s ON s.id=r.song_id JOIN evaluations e ON e.recording_id=r.id WHERE r.user_id=$1 ';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function value(body: CreateRecordingDto, key: keyof CreateRecordingDto) {
  const v = body[key];
  if (typeof v !== 'string' || !v.trim() || v.length > 250)
    throw new BadRequestException(key + ' 값이 필요합니다.');
  return v.trim();
}
function integer(
  body: CreateRecordingDto,
  key: keyof CreateRecordingDto,
  min: number,
  max: number,
) {
  const raw = value(body, key),
    n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < min || n > max)
    throw new BadRequestException(key + ' 범위를 확인하세요.');
  return n;
}
@Injectable()
export class RecordingsService implements OnApplicationBootstrap {
  constructor(
    private readonly config: ConfigService,
    private db: DataSource,
    private user: UsersService,
    private files: AudioStore,
  ) {}
  async onApplicationBootstrap() {
    await this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(291011)');
      for (const id of await this.files.keys()) {
        if (uuid.test(id) && !(await tx.existsBy(Recording, { id })))
          await this.files.remove(id);
      }
    });
  }
  async list() {
    return {
      items: await this.db.query<Record<string, unknown>[]>(
        'SELECT ' +
          fields +
          joined +
          ' ORDER BY recorded_at DESC,created_at DESC,r.id DESC',
        [await this.user.id()],
      ),
    };
  }
  async detail(id: string) {
    if (!uuid.test(id)) throw new NotFoundException();
    const [row] = await this.db.query<
      {
        songId: string;
        backingTrackVersion: string;
      }[]
    >(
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
  async audio(id: string, res: Response) {
    if (!uuid.test(id)) throw new NotFoundException();
    const r = await this.db
      .getRepository(Recording)
      .findOneBy({ id, userId: await this.user.id() });
    if (!r) throw new NotFoundException();
    res.set({ 'Content-Type': r.mime, 'Cache-Control': 'private, no-store' });
    this.files.send(id, res);
  }
  async save(file: Express.Multer.File | undefined, body: CreateRecordingDto) {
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
    const mime = await inspectAudio(
      file.buffer,
      duration,
      this.config.get<string>('FFPROBE_PATH', 'ffprobe'),
    );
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
      const old = await tx.findOneBy(Recording, {
        userId: owner,
        clientId: client,
      });
      if (old) {
        if (old.fingerprint !== fingerprint)
          throw new ConflictException(
            '같은 키에 다른 녹음이 등록되어 있습니다.',
          );
        if (!(await this.files.exists(old.id)))
          await this.files.put(old.id, file.buffer);
        return { id: old.id, clientRecordingId: client };
      }
      if (!(await tx.existsBy(Track, { songId: song, version })))
        throw new BadRequestException('곡 또는 MR 버전이 없습니다.');
      await tx.insert(Recording, {
        id,
        userId: owner,
        clientId: client,
        songId: song,
        version,
        mode,
        instrument,
        recordedAt: new Date(recorded),
        durationMs: duration,
        offsetMs: offset,
        mime,
        fingerprint,
      });
      await tx.insert(Evaluation, { recordingId: id });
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
