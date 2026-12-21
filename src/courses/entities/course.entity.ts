import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'created_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  createdByUserId!: string | null;

  @Column({
    name: 'title',
    length: 255,
  })
  title!: string;

  @Column({
    name: 'description',
    type: 'text',
    nullable: true,
  })
  description?: string;

  @Column({
    name: 'duration_minutes',
    default: 60,
  })
  durationMinutes!: number;

  @Column({
    name: 'max_participants',
    default: 20,
  })
  maxParticipants!: number;

  @Column({
    name: 'level',
    default: 'ALL_LEVELS',
  })
  level!: string;

  @Column({
    name: 'color',
    nullable: true,
    length: 20,
  })
  color?: string;

  @Column({
    name: 'course_contents',
    type: 'text',
    array: true,
    default: () => "'{}'::text[]",
  })
  courseContents!: string[];

  @Column({
    name: 'participant_focus',
    type: 'text',
    array: true,
    default: () => "'{}'::text[]",
  })
  participantFocus!: string[];

  @Column({ name: 'course_type', length: 32, default: 'UNLIMITED' })
  courseType!: string;

  @Column({ name: 'is_published', default: false })
  isPublished!: boolean;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate!: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate!: string | null;

  @Column({ name: 'execution_date', type: 'date', nullable: true })
  executionDate!: string | null;

  @Column({ name: 'weekdays', type: 'smallint', array: true, nullable: true })
  weekdays!: number[] | null;

  @Column({ name: 'start_time', type: 'time', nullable: true })
  startTime!: string | null;

  @Column({ name: 'end_time', type: 'time', nullable: true })
  endTime!: string | null;

  @Column({
    name: 'is_active',
    default: true,
  })
  isActive!: boolean;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
