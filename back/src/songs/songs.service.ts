import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Song } from './entities/song.entity';
import { Track } from './entities/track.entity';
import { trackUrl } from './track-url';
@Injectable()
export class SongsService {
  constructor(
    @InjectRepository(Song) private songs: Repository<Song>,
    @InjectRepository(Track) private tracks: Repository<Track>,
  ) {}
  private catalog() {
    return this.songs
      .createQueryBuilder('s')
      .innerJoin(Track, 't', 't.songId=s.id AND t.version=s.currentVersion')
      .select('s.id', 'id')
      .addSelect('s.title', 'title')
      .addSelect('s.artist', 'artist')
      .addSelect('t.durationMs', 'durationMs')
      .addSelect('t.guideNotes', 'guideNotes')
      .addSelect('t.version', 'backingTrackVersion');
  }
  private view(s: { id: string; backingTrackVersion: string }) {
    return { ...s, backingTrackUrl: trackUrl(s.id, s.backingTrackVersion) };
  }
  async list(q: string) {
    const rows = await this.catalog()
      .where('s.title ILIKE :q OR s.artist ILIKE :q', { q: '%' + q + '%' })
      .orderBy('s.title')
      .getRawMany<{ id: string; backingTrackVersion: string }>();
    return { items: rows.map((s) => this.view(s)) };
  }
  async detail(id: string) {
    const s = await this.catalog()
      .where('s.id=:id', { id })
      .getRawOne<{ id: string; backingTrackVersion: string }>();
    if (!s) throw new NotFoundException();
    return this.view(s);
  }
  async filename(songId: string, version: string) {
    const t = await this.tracks.findOneBy({ songId, version });
    if (!t) throw new NotFoundException();
    return t.filename;
  }
}
