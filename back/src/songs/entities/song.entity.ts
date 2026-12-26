import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('songs')
export class Song {
  @PrimaryColumn({ name: 'id', type: 'text' })
  id!: string;

  @Column({ name: 'title', type: 'text' })
  title!: string;

  @Column({ name: 'artist', type: 'text' })
  artist!: string;

  @Column({ name: 'current_version', type: 'text' })
  currentVersion!: string;
}
