import { ConfigService } from '@nestjs/config';
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { SettingsDto } from './dto/settings.dto';
function pitch(value: unknown) {
  if (typeof value !== 'string') return NaN;
  const match = /^([A-G])(#?)([0-8])$/.exec(value);
  return match
    ? Number(match[3]) * 12 +
        ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1]] ?? 0) +
        Number(Boolean(match[2]))
    : NaN;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly config: ConfigService,
    @InjectRepository(User) private users: Repository<User>,
  ) {}
  async id() {
    const id = this.config.get<string>('DEV_USER_ID');
    if (!id || this.config.get<string>('NODE_ENV') === 'production')
      throw new UnauthorizedException(
        '개발 사용자 설정 또는 인증이 필요합니다.',
      );
    await this.users
      .createQueryBuilder()
      .insert()
      .values({ id })
      .orIgnore()
      .execute();
    return id;
  }
  async settings(body: SettingsDto) {
    const goal = body?.dailyGoalMinutes,
      range = body?.vocalRange;
    if (
      goal !== undefined &&
      (typeof goal !== 'number' ||
        !Number.isInteger(goal) ||
        goal < 1 ||
        goal > 2147483647)
    )
      throw new BadRequestException('목표는 양의 정수입니다.');
    if (range !== undefined && range !== null) {
      const r = range;
      const low = pitch(r.lowestNote),
        high = pitch(r.highestNote);
      if (!Number.isFinite(low + high) || low > high)
        throw new BadRequestException('음역대를 확인하세요.');
    }

    const id = await this.id();
    const changes = {
      ...(goal !== undefined ? { dailyGoalMinutes: goal } : {}),
      ...(range !== undefined ? { vocalRange: range } : {}),
    };
    if (Object.keys(changes).length) await this.users.update(id, changes);
    return this.users
      .findOneByOrFail({ id })
      .then(({ dailyGoalMinutes, vocalRange }) => ({
        dailyGoalMinutes,
        vocalRange,
      }));
  }
}
