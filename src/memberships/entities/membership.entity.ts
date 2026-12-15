import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import {
  MembershipProduct,
} from './membership-product.entity.js';

@Entity('memberships')
export class Membership {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'membership_product_id',
    type: 'uuid',
  })
  membershipProductId!: string;

  @Column()
  status!: string;

  @Column({
    name: 'starts_at',
    type: 'timestamp',
  })
  startsAt!: Date;

  @Column({
    name: 'expires_at',
    type: 'timestamp',
    nullable: true,
  })
  expiresAt?: Date;

  @Column({
    name: 'remaining_credits',
    nullable: true,
  })
  remainingCredits?: number;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;

  @ManyToOne(
    () => MembershipProduct,
    {
      nullable: true,
    },
  )
  @JoinColumn({
    name: 'membership_product_id',
  })
  product?: MembershipProduct;
}
