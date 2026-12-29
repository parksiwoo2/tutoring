import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('users')
export class User {
  @PrimaryColumn({ name: 'id', type: 'text' })
  id!: string;

  @Column({ name: 'daily_goal_minutes', type: 'integer', default: 20 })
  dailyGoalMinutes!: number;

  @Column({ name: 'vocal_range', type: 'jsonb', nullable: true })
  vocalRange!: Record<string, unknown> | null;
}
