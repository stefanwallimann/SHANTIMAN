import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('course_sessions')
export class CourseSession {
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
    name: 'course_id',
    type: 'uuid',
  })
  courseId!: string;

  @Column({
    name: 'schedule_entry_id',
    type: 'uuid',
    nullable: true,
  })
  scheduleEntryId!: string | null;

  @Column({
    name: 'location_id',
    type: 'uuid',
  })
  locationId!: string;

  @Column({
    name: 'staff_id',
    type: 'uuid',
  })
  staffId!: string;

  @Column({
    name: 'start_at',
    type: 'timestamp',
  })
  startAt!: Date;

  @Column({
    name: 'end_at',
    type: 'timestamp',
  })
  endAt!: Date;

  @Column({
    name: 'max_participants',
  })
  maxParticipants!: number;

  @Column({
    name: 'status',
    default: 'SCHEDULED',
  })
  status!: string;

  @Column({
    name: 'notes',
    type: 'text',
    nullable: true,
  })
  notes?: string;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
