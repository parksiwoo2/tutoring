import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('lessons')
export class Lesson {
  @PrimaryColumn({ name: 'id', type: 'text' })
  id!: string;

  @Column({ name: 'title', type: 'text' })
  title!: string;

  @Column({ name: 'mode', type: 'text' })
  mode!: string;

  @Column({ name: 'level', type: 'text' })
  level!: string;

  @Column({ name: 'minutes', type: 'integer' })
  minutes!: number;

  @Column({ name: 'description', type: 'text' })
  description!: string;

  @Column({ name: 'steps', type: 'text', array: true })
  steps!: string[];
}
