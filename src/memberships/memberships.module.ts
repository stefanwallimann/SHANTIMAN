import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Membership,
} from './entities/membership.entity.js';

import {
  MembershipProduct,
} from './entities/membership-product.entity.js';

import {
  MembershipTransaction,
} from './entities/membership-transaction.entity.js';

import {
  MembershipsController,
} from './memberships.controller.js';

import {
  MembershipsService,
} from './memberships.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Membership,
      MembershipProduct,
      MembershipTransaction,
    ]),
  ],

  controllers: [
    MembershipsController,
  ],

  providers: [
    MembershipsService,
  ],

  exports: [
    MembershipsService,
  ],
})
export class MembershipsModule {}
