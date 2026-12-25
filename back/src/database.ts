import 'dotenv/config';
import {
  Injectable,
  OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { Pool, PoolClient, QueryResultRow } from 'pg';

@Injectable()
export class Database implements OnModuleDestroy {
  readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  async rows<T extends QueryResultRow>(
    sql: string,
    args: unknown[] = [],
  ): Promise<T[]> {
    return (await this.pool.query<T>(sql, args)).rows;
  }
  async transaction<T>(run: (client: PoolClient) => Promise<T>) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await run(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async onModuleDestroy() {
    await this.pool.end();
  }
}
@Injectable()
export class CurrentUser {
  constructor(private db: Database) {}
  async id() {
    const id = process.env.DEV_USER_ID;
    if (!id || process.env.NODE_ENV === 'production')
      throw new UnauthorizedException(
        '개발 사용자 설정 또는 인증이 필요합니다.',
      );
    await this.db.rows(
      'INSERT INTO users(id) VALUES ($1) ON CONFLICT DO NOTHING',
      [id],
    );
    return id;
  }
}
