import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('attendances')
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'booking_id',
    type: 'uuid',
  })
  bookingId!: string;

  @Column({
    name: 'session_id',
    type: 'uuid',
  })
  sessionId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'membership_id',
    type: 'uuid',
    nullable: true,
  })
  membershipId?: string;

  @Column()
  status!: string;

  @Column({
    name: 'checked_in_at',
    type: 'timestamp',
    nullable: true,
  })
  checkedInAt?: Date;

  @Column({
    name: 'completed_at',
    type: 'timestamp',
    nullable: true,
  })
  completedAt?: Date;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
