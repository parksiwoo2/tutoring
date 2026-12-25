import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Put,
  Query,
  Res,
  Header,
} from '@nestjs/common';
import type { Response } from 'express';
import { resolve } from 'node:path';
import { CurrentUser, Database } from './database';
export function trackUrl(song: string, version: string) {
  return (
    '/api/media/tracks/' +
    encodeURIComponent(song) +
    '/' +
    encodeURIComponent(version)
  );
}
function modeFilter(mode?: string) {
  if (mode !== undefined && !['vocal', 'instrument'].includes(mode))
    throw new BadRequestException('연습 모드를 확인하세요.');
  return mode ?? null;
}
function pitch(value: unknown) {
  if (typeof value !== 'string') return NaN;
  const match = /^([A-G])(#?)([0-8])$/.exec(value);
  return match
    ? Number(match[3]) * 12 +
        ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1]] ?? 0) +
        Number(Boolean(match[2]))
    : NaN;
}
const songSelect =
  'SELECT s.id,s.title,s.artist,t.duration_ms AS "durationMs",t.version AS "backingTrackVersion" FROM songs s JOIN tracks t ON (s.id,s.current_version)=(t.song_id,t.version)';
const lessonSelect =
  'SELECT l.id,l.title,l.mode,l.level,l.minutes AS "estimatedMinutes",coalesce(c.completed,false) AS completed';
const lessonFrom =
  ' FROM lessons l LEFT JOIN completions c ON c.lesson_id=l.id AND c.user_id=$1 ';
@Controller('api')
export class LibraryController {
  constructor(
    private db: Database,
    private user: CurrentUser,
  ) {}
  @Get('me') @Header('Cache-Control', 'private, no-store') async me() {
    return { id: await this.user.id() };
  }
  @Get('home') @Header('Cache-Control', 'private, no-store') async home() {
    const id = await this.user.id();
    return (
      await this.db.rows(
        `SELECT daily_goal_minutes AS "dailyGoalMinutes",vocal_range AS "vocalRange",
 (SELECT coalesce(sum(duration_ms),0)::float8 FROM recordings WHERE user_id=u.id AND (recorded_at AT TIME ZONE 'Asia/Seoul')::date=(now() AT TIME ZONE 'Asia/Seoul')::date) AS "todayPracticeMs",
 (SELECT score FROM recordings JOIN evaluations ON recording_id=recordings.id WHERE user_id=u.id AND status='completed' ORDER BY recorded_at DESC,created_at DESC LIMIT 1) AS "latestScore" FROM users u WHERE id=$1`,
        [id],
      )
    )[0];
  }
  @Patch('me/practice-settings') async settings(
    @Body() body: Record<string, unknown>,
  ) {
    const goal = body?.dailyGoalMinutes,
      range = body?.vocalRange;
    if (
      goal !== undefined &&
      (typeof goal !== 'number' ||
        !Number.isInteger(goal) ||
        goal < 1 ||
        goal > 2147483647)
    )
      throw new BadRequestException('목표는 양의 정수입니다.');
    if (range !== undefined && range !== null) {
      const r = range as Record<string, unknown>;
      const low = pitch(r.lowestNote),
        high = pitch(r.highestNote);
      if (!Number.isFinite(low + high) || low > high)
        throw new BadRequestException('음역대를 확인하세요.');
    }
    return (
      await this.db.rows(
        'UPDATE users SET daily_goal_minutes=coalesce($2,daily_goal_minutes),vocal_range=CASE WHEN $3 THEN $4::jsonb ELSE vocal_range END WHERE id=$1 RETURNING daily_goal_minutes AS "dailyGoalMinutes",vocal_range AS "vocalRange"',
        [
          await this.user.id(),
          goal ?? null,
          range !== undefined,
          range == null ? null : JSON.stringify(range),
        ],
      )
    )[0];
  }
  private async selectSongs(where: string, params: string[]) {
    return (
      await this.db.rows<{ id: string; backingTrackVersion: string }>(
        songSelect + where,
        params,
      )
    ).map((s) => ({
      ...s,
      backingTrackUrl: trackUrl(s.id, s.backingTrackVersion),
    }));
  }
  @Get('songs') async songs(@Query('q') q = '') {
    return {
      items: await this.selectSongs(
        ' WHERE s.title ILIKE $1 OR s.artist ILIKE $1 ORDER BY s.title',
        ['%' + q + '%'],
      ),
    };
  }
  @Get('songs/:id') async song(@Param('id') id: string) {
    const [s] = await this.selectSongs(' WHERE s.id=$1', [id]);
    if (!s) throw new NotFoundException();
    return s;
  }
  @Get('media/tracks/:song/:version') async track(
    @Param('song') song: string,
    @Param('version') version: string,
    @Res() res: Response,
  ) {
    const [r] = await this.db.rows<{ filename: string }>(
      'SELECT filename FROM tracks WHERE song_id=$1 AND version=$2',
      [song, version],
    );
    if (!r) throw new NotFoundException();
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolve(process.env.MR_DIR ?? 'media', r.filename), {
      cacheControl: false,
    });
  }
  @Get('lessons') async lessons(@Query('mode') mode?: string) {
    return {
      items: await this.db.rows(
        lessonSelect +
          lessonFrom +
          ' WHERE ($2::text IS NULL OR mode=$2) ORDER BY l.id',
        [await this.user.id(), modeFilter(mode)],
      ),
    };
  }
  @Get('lessons/:id') async lesson(@Param('id') id: string) {
    const [r] = await this.db.rows(
      lessonSelect + ',l.description,l.steps' + lessonFrom + ' WHERE l.id=$2',
      [await this.user.id(), id],
    );
    if (!r) throw new NotFoundException();
    return r;
  }
  @Put('lessons/:id/completion') async completion(
    @Param('id') id: string,
    @Body('completed') completed: unknown,
  ) {
    if (typeof completed !== 'boolean') throw new BadRequestException();
    const [r] = await this.db.rows(
      'INSERT INTO completions SELECT $1,id,$3 FROM lessons WHERE id=$2 ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=excluded.completed RETURNING completed',
      [await this.user.id(), id, completed],
    );
    if (!r) throw new NotFoundException();
    return r;
  }
}
