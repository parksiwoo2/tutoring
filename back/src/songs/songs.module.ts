import { Module } from '@nestjs/common';
import { SongsService } from './songs.service';
import { SongsController } from './songs.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Song } from './entities/song.entity';
import { Track } from './entities/track.entity';
@Module({
  imports: [TypeOrmModule.forFeature([Song, Track])],
  controllers: [SongsController],
  providers: [SongsService],
})
export class SongsModule {}
