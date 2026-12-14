import {
  Module,
} from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  BillingProduct,
} from './entities/billing-product.entity.js';

import {
  BillingPurchase,
} from './entities/billing-purchase.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  BillingService,
} from './billing.service.js';

import {
  BillingFulfillmentService,
} from './billing-fulfillment.service.js';

import {
  MembershipFulfillmentService,
} from './membership-fulfillment.service.js';

import {
  BillingController,
} from './billing.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BillingProduct,
      BillingPurchase,
      MembershipProduct,
      Membership,
      MembershipTransaction,
    ]),
  ],

  controllers: [
    BillingController,
  ],

  providers: [
    BillingService,
    BillingFulfillmentService,
    MembershipFulfillmentService,
  ],

  exports: [
    BillingService,
    BillingFulfillmentService,
    MembershipFulfillmentService,
  ],
})
export class BillingModule {}
