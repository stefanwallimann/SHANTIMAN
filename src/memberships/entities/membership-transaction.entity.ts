import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('membership_transactions')
export class MembershipTransaction {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'membership_id',
    type: 'uuid',
  })
  membershipId!: string;

  @Column({
    name: 'attendance_id',
    type: 'uuid',
    nullable: true,
  })
  attendanceId?: string;

  @Column({
    name: 'credits_change',
  })
  creditsChange!: number;

  @Column({
    nullable: true,
    type: 'text',
  })
  description?: string;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;
}
