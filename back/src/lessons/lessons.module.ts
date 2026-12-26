import { Module } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { LessonsController } from './lessons.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Lesson } from './entities/lesson.entity';
import { Completion } from './entities/completion.entity';
import { UsersModule } from '../users/users.module';
@Module({
  imports: [TypeOrmModule.forFeature([Lesson, Completion]), UsersModule],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule {}
