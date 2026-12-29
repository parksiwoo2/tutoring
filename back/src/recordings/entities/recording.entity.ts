import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('recordings')
export class Recording {
  @PrimaryColumn({ name: 'id', type: 'uuid' })
  id!: string;

  @Column({ name: 'user_id', type: 'text' })
  userId!: string;

  @Column({ name: 'client_id', type: 'text' })
  clientId!: string;

  @Column({ name: 'song_id', type: 'text' })
  songId!: string;

  @Column({ name: 'version', type: 'text' })
  version!: string;

  @Column({ name: 'mode', type: 'text' })
  mode!: string;

  @Column({ name: 'instrument', type: 'text', nullable: true })
  instrument!: string | null;

  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt!: Date;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt!: Date;

  @Column({ name: 'duration_ms', type: 'integer' })
  durationMs!: number;

  @Column({ name: 'offset_ms', type: 'integer' })
  offsetMs!: number;

  @Column({ name: 'mime', type: 'text' })
  mime!: string;

  @Column({ name: 'fingerprint', type: 'text' })
  fingerprint!: string;
}
