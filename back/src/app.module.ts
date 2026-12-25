import { APP_GUARD } from '@nestjs/core';
import { IdentityGuard } from './identity.guard';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { Database, CurrentUser } from './database';
import { AudioStore, LocalAudioStore } from './audio-store';
import { LibraryController } from './library.controller';
import { RecordingsController } from './recordings.controller';
@Module({
  controllers: [AppController, LibraryController, RecordingsController],
  providers: [
    { provide: APP_GUARD, useClass: IdentityGuard },
    AppService,
    Database,
    CurrentUser,
    { provide: AudioStore, useClass: LocalAudioStore },
  ],
})
export class AppModule {}
