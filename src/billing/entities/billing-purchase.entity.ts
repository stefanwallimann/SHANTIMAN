import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

import {
  BillingPurchaseStatus,
} from './billing-purchase-status.enum.js';

import {
  PurchaseActivationStatus,
} from './purchase-activation-status.enum.js';

import {
  PurchaseFulfillmentStatus,
} from './purchase-fulfillment-status.enum.js';

@Entity('billing_purchases')
export class BillingPurchase {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Index()
  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'billing_product_id',
    type: 'uuid',
  })
  billingProductId!: string;

  @Column({
    name: 'membership_product_id',
    type: 'uuid',
    nullable: true,
  })
  membershipProductId?: string;

  @Column({
    type: 'enum',
    enum: BillingPurchaseStatus,
    default:
      BillingPurchaseStatus.PENDING,
  })
  status!: BillingPurchaseStatus;

  @Column({
    name: 'purchase_date',
    type: 'timestamp',
  })
  purchaseDate!: Date;

  @Column({
    name: 'activation_status',
    type: 'enum',
    enum: PurchaseActivationStatus,
    default:
      PurchaseActivationStatus.NOT_ACTIVATED,
  })
  activationStatus!:
    PurchaseActivationStatus;

  @Column({
    name: 'activated_at',
    nullable: true,
  })
  activatedAt?: Date;

  @Column({
    name: 'fulfillment_status',
    type: 'enum',
    enum: PurchaseFulfillmentStatus,
    default:
      PurchaseFulfillmentStatus.NOT_FULFILLED,
  })
  fulfillmentStatus!:
    PurchaseFulfillmentStatus;

  @Column({
    name: 'fulfilled_at',
    nullable: true,
  })
  fulfilledAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
