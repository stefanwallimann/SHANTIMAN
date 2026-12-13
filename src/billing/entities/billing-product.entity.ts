import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

import {
  BillingProductType,
} from './billing-product-type.enum.js';

@Entity('billing_products')
export class BillingProduct {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column()
  name!: string;

  @Column({
    nullable: true,
  })
  description?: string;

  @Column({
    default: true,
  })
  active!: boolean;

  @Column({
    name: 'price_amount',
    type: 'numeric',
    precision: 10,
    scale: 2,
  })
  priceAmount!: number;

  @Column({
    name: 'price_currency',
    default: 'CHF',
  })
  priceCurrency!: string;

  @Column({
    name: 'membership_product_id',
    type: 'uuid',
    nullable: true,
  })
  membershipProductId?: string;

  @Column({
    type: 'enum',
    enum: BillingProductType,
  })
  type!: BillingProductType;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
