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
  BillingService,
} from './billing.service.js';

import {
  BillingFulfillmentService,
} from './billing-fulfillment.service.js';

import {
  BillingController,
} from './billing.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BillingProduct,
      BillingPurchase,
      MembershipProduct,
    ]),
  ],

  controllers: [
    BillingController,
  ],

  providers: [
    BillingService,
    BillingFulfillmentService,
  ],

  exports: [
    BillingService,
    BillingFulfillmentService,
  ],
})
export class BillingModule {}
