import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UsersService } from '../users/users.service';
@Injectable()
export class HomeService {
  constructor(
    private db: DataSource,
    private user: UsersService,
  ) {}
  async home() {
    const id = await this.user.id();
    return (
      await this.db.query<Record<string, unknown>[]>(
        `SELECT daily_goal_minutes AS "dailyGoalMinutes",vocal_range AS "vocalRange",
 (SELECT coalesce(sum(duration_ms),0)::float8 FROM recordings WHERE user_id=u.id AND (recorded_at AT TIME ZONE 'Asia/Seoul')::date=(now() AT TIME ZONE 'Asia/Seoul')::date) AS "todayPracticeMs",
 (SELECT score FROM recordings JOIN evaluations ON recording_id=recordings.id WHERE user_id=u.id AND status='completed' ORDER BY recorded_at DESC,created_at DESC LIMIT 1) AS "latestScore" FROM users u WHERE id=$1`,
        [id],
      )
    )[0];
  }
}
