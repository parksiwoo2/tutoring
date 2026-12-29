import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';
import { Completion } from './entities/completion.entity';
import { UsersService } from '../users/users.service';
@Injectable()
export class LessonsService {
  constructor(
    @InjectRepository(Lesson) private lessons: Repository<Lesson>,
    @InjectRepository(Completion) private completions: Repository<Completion>,
    private user: UsersService,
  ) {}
  private async catalog() {
    return this.lessons
      .createQueryBuilder('l')
      .leftJoin(Completion, 'c', 'c.lessonId=l.id AND c.userId=:user', {
        user: await this.user.id(),
      })
      .where("l.mode='vocal'")
      .select('l.id', 'id')
      .addSelect('l.title', 'title')
      .addSelect('l.mode', 'mode')
      .addSelect('l.level', 'level')
      .addSelect('l.minutes', 'estimatedMinutes')
      .addSelect('coalesce(c.completed,false)', 'completed');
  }
  async list(mode?: string) {
    const q = await this.catalog();
    if (mode !== undefined) {
      if (mode !== 'vocal')
        throw new BadRequestException('연습 모드를 확인하세요.');
      q.where('l.mode=:mode', { mode });
    }
    return {
      items: await q.orderBy('l.id').getRawMany<Record<string, unknown>>(),
    };
  }
  async detail(id: string) {
    const l = await (
      await this.catalog()
    )
      .addSelect('l.description', 'description')
      .addSelect('l.steps', 'steps')
      .andWhere('l.id=:id', { id })
      .getRawOne<Record<string, unknown>>();
    if (!l) throw new NotFoundException();
    return l;
  }
  async completion(lessonId: string, completed: boolean) {
    if (typeof completed !== 'boolean') throw new BadRequestException();
    const userId = await this.user.id();
    if (!(await this.lessons.existsBy({ id: lessonId, mode: 'vocal' })))
      throw new NotFoundException();
    await this.completions.upsert({ lessonId, userId, completed }, [
      'lessonId',
      'userId',
    ]);
    return { completed };
  }
}
