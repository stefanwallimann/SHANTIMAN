import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('lessons')
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ name: 'location_override', type: 'varchar', length: 255, nullable: true })
  locationOverride!: string | null;

  @Column({ name: 'duration_override_minutes', type: 'integer', nullable: true })
  durationOverrideMinutes!: number | null;

  @Column({ name: 'capacity_override', type: 'integer', nullable: true })
  capacityOverride!: number | null;

  @Column({ name: 'minimum_participants_override', type: 'integer', nullable: true })
  minimumParticipantsOverride!: number | null;

  @Column({ name: 'registration_deadline_override_minutes', type: 'integer', nullable: true })
  registrationDeadlineOverrideMinutes!: number | null;

  @Column({ name: 'cancellation_deadline_override_minutes', type: 'integer', nullable: true })
  cancellationDeadlineOverrideMinutes!: number | null;

  @Column({ name: 'recurrence_group_id', type: 'uuid', nullable: true })
  recurrenceGroupId!: string | null;

  @Column({ name: 'is_recurrence_exception', default: false })
  isRecurrenceException!: boolean;

  @Column({ name: 'replacement_for_lesson_id', type: 'uuid', nullable: true })
  replacementForLessonId!: string | null;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'completed_by_user_id', type: 'uuid', nullable: true })
  completedByUserId!: string | null;

  @Column({ name: 'completed_location', type: 'varchar', length: 255, nullable: true })
  completedLocation!: string | null;

  @Column({ name: 'completed_duration_minutes', type: 'integer', nullable: true })
  completedDurationMinutes!: number | null;

  @Column({ name: 'completed_capacity', type: 'integer', nullable: true })
  completedCapacity!: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
