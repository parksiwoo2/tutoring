import { Module } from '@nestjs/common';
import { RecordingsService } from './recordings.service';
import { RecordingsController } from './recordings.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recording } from './entities/recording.entity';
import { Evaluation } from './entities/evaluation.entity';
import { UsersModule } from '../users/users.module';
import { AudioStore, LocalAudioStore } from './audio-store';
@Module({
  imports: [TypeOrmModule.forFeature([Recording, Evaluation]), UsersModule],
  controllers: [RecordingsController],
  providers: [
    RecordingsService,
    { provide: AudioStore, useClass: LocalAudioStore },
  ],
})
export class RecordingsModule {}
