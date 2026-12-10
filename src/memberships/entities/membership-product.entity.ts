import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('membership_products')
export class MembershipProduct {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column()
  name!: string;

  @Column()
  type!: string;

  @Column({
    nullable: true,
  })
  credits?: number;

  @Column({
    name: 'usage_limit',
    nullable: true,
  })
  usageLimit?: number;

  @Column({
    name: 'usage_period',
    nullable: true,
  })
  usagePeriod?: string;

  @Column({
    name: 'validity_days',
    nullable: true,
  })
  validityDays?: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
  })
  price!: number;

  @Column({
    default: 'CHF',
  })
  currency!: string;

  @Column({
    nullable: true,
    type: 'text',
  })
  description?: string;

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
