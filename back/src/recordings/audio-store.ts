import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  Injectable,
  UnsupportedMediaTypeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
import { access, mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import type { Response } from 'express';
import { resolve, join } from 'node:path';

export abstract class AudioStore {
  abstract put(id: string, bytes: Buffer): Promise<void>;
  abstract remove(id: string): Promise<void>;
  abstract exists(id: string): Promise<boolean>;
  abstract keys(): Promise<string[]>;
  abstract send(id: string, res: Response): void;
}
@Injectable()
export class LocalAudioStore extends AudioStore {
  private readonly root: string;
  constructor(config: ConfigService) {
    super();
    this.root = resolve(config.get<string>('AUDIO_DIR', 'data/recordings'));
  }
  send(id: string, res: Response) {
    res.sendFile(this.path(id), { cacheControl: false });
  }
  private path(id: string) {
    return join(this.root, id);
  }
  async exists(id: string) {
    try {
      await access(this.path(id));
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
      throw e;
    }
  }
  async keys() {
    await mkdir(this.root, { recursive: true });
    return readdir(this.root);
  }
  async put(id: string, bytes: Buffer) {
    await mkdir(this.root, { recursive: true });
    await writeFile(this.path(id), bytes, { flag: 'wx', flush: true });
  }
  async remove(id: string) {
    await unlink(this.path(id)).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== 'ENOENT') throw e;
    });
  }
}

export async function inspectAudio(
  bytes: Buffer,
  durationMs: number,
  ffprobePath: string,
): Promise<string> {
  const mp4 = bytes.toString('ascii', 4, 8) === 'ftyp';
  const webm =
    bytes.subarray(0, 4).toString('hex') === '1a45dfa3' &&
    bytes.subarray(0, 128).includes(Buffer.from('webm'));
  if (!mp4 && !webm)
    throw new UnsupportedMediaTypeException(
      'WebM/Opus 또는 MP4/AAC 파일이 필요합니다.',
    );
  // Scan packets incrementally: browser WebM files often omit a container duration.
  const mediaMs = await new Promise<number>((ok, fail) => {
    const child = spawn(
      ffprobePath,
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'pipe',
        '-f',
        mp4 ? 'mov' : 'matroska',
        '-show_entries',
        'packet=pts_time,duration_time:stream=codec_type,codec_name',
        '-of',
        'compact',
        'pipe:0',
      ],
      { windowsHide: true },
    );
    let first = Infinity,
      last = -Infinity,
      streams = 0,
      supported = false;
    const lines = createInterface({ input: child.stdout });
    lines.on('line', (line) => {
      const [kind, ...pairs] = line.split('|');
      const fields: Record<string, string> = {};
      for (const pair of pairs) {
        const [name, value] = pair.split('=');
        fields[name] = value;
      }
      if (kind === 'stream') {
        streams++;
        supported =
          fields.codec_type === 'audio' &&
          fields.codec_name === (mp4 ? 'aac' : 'opus');
      }
      if (kind === 'packet') {
        const start = Number(fields.pts_time);
        if (Number.isFinite(start)) {
          first = Math.min(first, start);
          last = Math.max(last, start + (Number(fields.duration_time) || 0));
        }
      }
    });
    const timer = setTimeout(() => {
      fail(new ServiceUnavailableException('오디오 검사 시간 초과'));
      child.kill();
    }, 15000);
    child.stderr.resume();
    child.stdin.on('error', () => {});
    child.stdin.end(bytes);
    child.on('error', () =>
      fail(
        new ServiceUnavailableException('오디오 검사기를 실행할 수 없습니다.'),
      ),
    );
    child.on('close', (code) => {
      clearTimeout(timer);
      if (
        code !== 0 ||
        streams !== 1 ||
        !supported ||
        !Number.isFinite(last - first)
      )
        return fail(
          new UnsupportedMediaTypeException(
            '재생 가능한 오디오 트랙이 필요합니다.',
          ),
        );
      ok((last - first) * 1000);
    });
  });
  if (Math.abs(mediaMs - durationMs) > Math.max(1200, mediaMs * 0.03))
    throw new BadRequestException(
      '녹음 길이가 오디오 내용과 일치하지 않습니다.',
    );
  return mp4 ? 'audio/mp4' : 'audio/webm';
}
