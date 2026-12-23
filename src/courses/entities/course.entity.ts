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

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'original_creator_id', type: 'uuid' })
  originalCreatorId!: string;

  @Column({ name: 'responsible_trainer_id', type: 'uuid' })
  responsibleTrainerId!: string;

  @Column({ type: 'varchar', length: 150 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  remarks!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  status!: string;

  @Column({ name: 'default_location', type: 'varchar', length: 255, nullable: true })
  defaultLocation!: string | null;

  @Column({ name: 'default_duration_minutes', type: 'integer' })
  defaultDurationMinutes!: number;

  @Column({ name: 'default_capacity', type: 'integer' })
  defaultCapacity!: number;

  @Column({ name: 'minimum_participants', type: 'integer', nullable: true })
  minimumParticipants!: number | null;

  @Column({ name: 'registration_deadline_minutes', type: 'integer', nullable: true })
  registrationDeadlineMinutes!: number | null;

  @Column({ name: 'cancellation_deadline_minutes', type: 'integer', nullable: true })
  cancellationDeadlineMinutes!: number | null;

  @Column({ name: 'lesson_checkin_enabled', default: false })
  lessonCheckinEnabled!: boolean;

  @Column({ type: 'integer', default: 0 })
  price!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
