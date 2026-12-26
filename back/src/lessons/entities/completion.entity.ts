import { Entity, Column, PrimaryColumn } from 'typeorm';
@Entity('completions')
export class Completion {
  @PrimaryColumn({ name: 'user_id', type: 'text' })
  userId!: string;

  @PrimaryColumn({ name: 'lesson_id', type: 'text' })
  lessonId!: string;

  @Column({ name: 'completed', type: 'boolean' })
  completed!: boolean;
}
