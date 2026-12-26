import 'dotenv/config';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityGuard } from './identity.guard';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { HomeModule } from './home/home.module';
import { RecordingsModule } from './recordings/recordings.module';
import { LessonsModule } from './lessons/lessons.module';
import { SongsModule } from './songs/songs.module';
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      autoLoadEntities: true,
      synchronize: false,
      migrationsRun: false,
      installExtensions: false,
    }),
    UsersModule,
    SongsModule,
    HomeModule,
    RecordingsModule,
    LessonsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: IdentityGuard }],
})
export class AppModule {}
