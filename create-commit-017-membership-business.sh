#!/bin/bash

mkdir -p src/memberships/enums

#
# ENUMS
#

cat > src/memberships/enums/membership-product-type.enum.ts <<'EOT'
export enum MembershipProductType {
  CREDIT_PACK =
    'CREDIT_PACK',

  PERIOD_MEMBERSHIP =
    'PERIOD_MEMBERSHIP',

  FLEX_MEMBERSHIP =
    'FLEX_MEMBERSHIP',

  UNLIMITED_MEMBERSHIP =
    'UNLIMITED_MEMBERSHIP',
}
EOT

cat > src/memberships/enums/membership-status.enum.ts <<'EOT'
export enum MembershipStatus {
  ACTIVE = 'ACTIVE',

  PAUSED = 'PAUSED',

  EXPIRED = 'EXPIRED',

  CANCELLED = 'CANCELLED',
}
EOT

cat > src/memberships/enums/usage-period.enum.ts <<'EOT'
export enum UsagePeriod {
  DAY = 'DAY',

  WEEK = 'WEEK',

  MONTH = 'MONTH',

  YEAR = 'YEAR',
}
EOT

#
# MEMBERSHIPS SERVICE
#

cat > src/memberships/memberships.service.ts <<'EOT'
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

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
  CreateMembershipDto,
} from './dto/create-membership.dto.js';

import {
  MembershipProductType,
} from './enums/membership-product-type.enum.js';

import {
  MembershipStatus,
} from './enums/membership-status.enum.js';

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly productsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly transactionsRepository:
      Repository<MembershipTransaction>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.membershipsRepository.find({
      where: {
        tenantId,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.membershipsRepository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }

  async create(
    dto: CreateMembershipDto,
    tenantId: string,
  ) {
    const product =
      await this.productsRepository.findOne({
        where: {
          id: dto.membershipProductId,
          tenantId,
        },
      });

    if (!product) {
      throw new NotFoundException(
        'Membership product not found',
      );
    }

    const startsAt =
      new Date(dto.startsAt);

    let expiresAt:
      Date | undefined;

    let remainingCredits:
      number | undefined;

    switch (product.type) {
      case MembershipProductType.CREDIT_PACK:
        remainingCredits =
          product.credits ?? 0;

        break;

      case MembershipProductType.PERIOD_MEMBERSHIP:
      case MembershipProductType.FLEX_MEMBERSHIP:
      case MembershipProductType.UNLIMITED_MEMBERSHIP:
        break;
    }

    if (product.validityDays) {
      expiresAt =
        new Date(startsAt);

      expiresAt.setDate(
        expiresAt.getDate()
        + product.validityDays,
      );
    }

    const membership =
      await this.membershipsRepository.save(
        this.membershipsRepository.create({
          tenantId,

          userId:
            dto.userId,

          membershipProductId:
            dto.membershipProductId,

          startsAt,

          expiresAt,

          remainingCredits,

          status:
            MembershipStatus.ACTIVE,
        }),
      );

    if (
      product.type ===
      MembershipProductType.CREDIT_PACK
    ) {
      await this.transactionsRepository.save(
        this.transactionsRepository.create({
          tenantId,

          membershipId:
            membership.id,

          creditsChange:
            remainingCredits ?? 0,

          description:
            'Initial credit allocation',
        }),
      );
    }

    return membership;
  }
}
EOT

#
# MEMBERSHIPS MODULE
#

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
EOT

echo ""
echo "==================================="
echo "COMMIT 017 APPLIED"
echo "==================================="
echo ""
echo "✅ MembershipProductType enum"
echo "✅ MembershipStatus enum"
echo "✅ UsagePeriod enum"
echo "✅ MembershipTransaction repository"
echo "✅ Automatic initial credit transaction"
echo "✅ Enum based business logic"
echo ""
