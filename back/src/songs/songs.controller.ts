import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { resolve } from 'node:path';
import { SongsService } from './songs.service';
import { SongQueryDto } from './dto/song-query.dto';
@Controller('api')
export class SongsController {
  constructor(private service: SongsService) {}
  @Get('songs') list(@Query() query: SongQueryDto) {
    return this.service.list(query.q ?? '');
  }
  @Get('songs/:id') detail(@Param('id') id: string) {
    return this.service.detail(id);
  }
  @Get('media/tracks/:song/:version') async track(
    @Param('song') song: string,
    @Param('version') version: string,
    @Res() res: Response,
  ) {
    const filename = await this.service.filename(song, version);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolve(process.env.MR_DIR ?? 'media', filename), {
      cacheControl: false,
    });
  }
}
