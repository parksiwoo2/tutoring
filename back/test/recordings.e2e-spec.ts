import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types';
import request from 'supertest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { DataSource } from 'typeorm';

describe('PostgreSQL recording contract', () => {
  let app: INestApplication<App>, db: DataSource, dir: string, bytes: Buffer;
  const owner = 'test-' + randomUUID(),
    song = 'test-' + randomUUID(),
    key = randomUUID();
  const oldOwner = process.env.DEV_USER_ID,
    oldDir = process.env.AUDIO_DIR;
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'cue-media-'));
    process.env.DEV_USER_ID = owner;
    process.env.AUDIO_DIR = dir;
    bytes = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=48000:cl=mono',
      '-t',
      '1',
      '-c:a',
      'libopus',
      '-f',
      'webm',
      'pipe:1',
    ]);
    app = (
      await Test.createTestingModule({ imports: [AppModule] }).compile()
    ).createNestApplication();
    await app.init();
    db = app.get(DataSource);
    await db.query("INSERT INTO songs VALUES($1,'검증','Cue','v1')", [song]);
    await db.query(
      "INSERT INTO tracks VALUES($1,'v1','click-v1.wav',8000),($1,'v2','click-v1.wav',8000)",
      [song],
    );
  });
  afterAll(async () => {
    if (db) {
      await db.query('DELETE FROM recordings WHERE user_id=$1', [owner]);
      await db.query('DELETE FROM completions WHERE user_id=$1', [owner]);
      await db.query('DELETE FROM users WHERE id=$1', [owner]);
      await db.query('DELETE FROM tracks WHERE song_id=$1', [song]);
      await db.query('DELETE FROM songs WHERE id=$1', [song]);
    }
    await app?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
    if (oldOwner === undefined) delete process.env.DEV_USER_ID;
    else process.env.DEV_USER_ID = oldOwner;
    if (oldDir === undefined) delete process.env.AUDIO_DIR;
    else process.env.AUDIO_DIR = oldDir;
  });
  function post(client: string, time: string, duration = 1000, blob = bytes) {
    return request(app.getHttpServer())
      .post('/api/recordings')
      .field({
        clientRecordingId: client,
        songId: song,
        backingTrackVersion: 'v1',
        mode: 'instrument',
        instrumentName: '피아노',
        durationMs: duration,
        mrStartOffsetMs: 180,
        recordedAt: time,
      })
      .attach('audio', blob, 'take.webm');
  }
  it('deduplicates concurrent posts, retains Seoul date and original MR, separates score null and zero', async () => {
    const seoul = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const now = new Date().toISOString(),
      yesterday = new Date(
        Date.parse(seoul + 'T00:00:00+09:00') - 1000,
      ).toISOString();
    const [a, b] = await Promise.all([
      post(key, yesterday).expect(201),
      post(key, yesterday).expect(201),
    ]);
    const first = a.body as { id: string };
    expect(b.body).toEqual(first);
    expect((await post(key, yesterday).expect(201)).body).toEqual(first);
    await post(key, yesterday, 999).expect(409);
    expect(await readdir(dir)).toEqual([first.id]);
    const http = request(app.getHttpServer());
    const catalog = await http
      .get('/api/songs?q=' + encodeURIComponent('검증'))
      .expect(200);
    expect((catalog.body as { items: unknown[] }).items).toContainEqual(
      expect.objectContaining({
        id: song,
        backingTrackVersion: 'v1',
        durationMs: 8000,
      }),
    );
    const lessons = await http.get('/api/lessons?mode=vocal').expect(200);
    expect((lessons.body as { items: unknown[] }).items).toContainEqual(
      expect.objectContaining({
        id: 'breath',
        mode: 'vocal',
        completed: false,
      }),
    );
    await http
      .put('/api/lessons/breath/completion')
      .send({ completed: true })
      .expect(200, { completed: true });
    const detail = await http.get('/api/lessons/breath').expect(200);
    expect(detail.body).toMatchObject({ completed: true });
    expect((detail.body as { steps: string[] }).steps.length).toBeGreaterThan(
      0,
    );
    await http
      .get('/api/home')
      .expect(200)
      .expect((r) =>
        expect(r.body).toMatchObject({ todayPracticeMs: 0, latestScore: null }),
      );
    await db.query("UPDATE songs SET current_version='v2' WHERE id=$1", [song]);
    await http
      .get('/api/songs/' + song)
      .expect((r) =>
        expect(r.body).toMatchObject({ backingTrackVersion: 'v2' }),
      );
    await http
      .get('/api/recordings/' + first.id)
      .expect(200)
      .expect((r) =>
        expect(r.body).toMatchObject({
          recordedAt: yesterday,
          score: null,
          feedback: null,
          evaluationStatus: 'not_requested',
          backingTrackUrl: '/api/media/tracks/' + song + '/v1',
          mrStartOffsetMs: 180,
        }),
      );
    await http
      .get('/api/media/tracks/' + song + '/v1')
      .set('Range', 'bytes=0-15')
      .expect(206);
    await http
      .get('/api/recordings/' + first.id + '/audio')
      .set('Range', 'bytes=0-15')
      .expect(206)
      .expect('Content-Type', 'audio/webm')
      .expect('Cache-Control', /no-store/);
    const second = (await post(randomUUID(), now).expect(201)).body as {
      id: string;
    };
    await http.get('/api/home').expect((r) =>
      expect(r.body).toMatchObject({
        todayPracticeMs: 1000,
        latestScore: null,
      }),
    );
    await db.query(
      "UPDATE evaluations SET status='completed',score=0,feedback=$2 WHERE recording_id=$1",
      [second.id, { summary: 'test', strengths: [], improvements: [] }],
    );
    await http
      .get('/api/home')
      .expect((r) =>
        expect(r.body).toMatchObject({ latestScore: 0, todayPracticeMs: 1000 }),
      );
    await http
      .get('/api/recordings')
      .expect((r) =>
        expect(
          (r.body as { items: { id: string }[] }).items.map((t) => t.id),
        ).toEqual([second.id, first.id]),
      );
    await post(randomUUID(), now, 30000).expect(400);
    await post(randomUUID(), now, 1000, Buffer.from('invalid')).expect(415);
    const mp4 = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=44100:cl=mono',
      '-t',
      '1',
      '-c:a',
      'aac',
      '-movflags',
      'frag_keyframe+empty_moov',
      '-f',
      'mp4',
      'pipe:1',
    ]);
    const aac = (await post(randomUUID(), now, 1000, mp4).expect(201)).body as {
      id: string;
    };
    await http
      .get('/api/recordings/' + aac.id + '/audio')
      .set('Range', 'bytes=8-31')
      .expect(206)
      .expect('Content-Type', 'audio/mp4');
    await http
      .patch('/api/me/practice-settings')
      .send({ dailyGoalMinutes: 0 })
      .expect(400);
    await http
      .patch('/api/me/practice-settings')
      .send({
        dailyGoalMinutes: 12,
        vocalRange: { lowestNote: 'C4', highestNote: 'F#5' },
      })
      .expect(200);
    await http
      .patch('/api/me/practice-settings')
      .send({ vocalRange: null })
      .expect((r) =>
        expect(r.body).toMatchObject({
          dailyGoalMinutes: 12,
          vocalRange: null,
        }),
      );
    await http
      .get('/api/recordings')
      .set('X-Expected-User', 'someone-else')
      .expect(401);
  }, 30000);
});
