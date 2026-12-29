import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('tracks')
export class Track {
  @PrimaryColumn({ name: 'song_id', type: 'text' })
  songId!: string;

  @PrimaryColumn({ name: 'version', type: 'text' })
  version!: string;

  @Column({ name: 'filename', type: 'text' })
  filename!: string;

  @Column({ name: 'duration_ms', type: 'integer' })
  durationMs!: number;
  @Column({ name: 'guide_notes', type: 'jsonb', nullable: true })
  guideNotes!: { startMs: number; endMs: number; midi: number }[] | null;
}
