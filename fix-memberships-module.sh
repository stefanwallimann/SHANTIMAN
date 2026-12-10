#!/bin/bash

cat > src/memberships/memberships.module.ts <<'EOT'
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
EOT

echo ""
echo "✅ MembershipsModule updated"
echo ""
