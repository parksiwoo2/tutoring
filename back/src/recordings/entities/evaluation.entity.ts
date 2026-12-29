import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('evaluations')
export class Evaluation {
  @PrimaryColumn({ name: 'recording_id', type: 'uuid' })
  recordingId!: string;

  @Column({ name: 'status', type: 'text', default: 'not_requested' })
  status!: string;

  @Column({ name: 'score', type: 'integer', nullable: true })
  score!: number | null;

  @Column({ name: 'feedback', type: 'jsonb', nullable: true })
  feedback!: Record<string, unknown> | null;
}
