import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { MembershipProduct }
  from '../memberships/entities/membership-product.entity.js';

import {
  MembershipProductsController,
} from './membership-products.controller.js';

import {
  MembershipProductsService,
} from './membership-products.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MembershipProduct,
    ]),
  ],

  controllers: [
    MembershipProductsController,
  ],

  providers: [
    MembershipProductsService,
  ],

  exports: [
    MembershipProductsService,
  ],
})
export class MembershipProductsModule {}
