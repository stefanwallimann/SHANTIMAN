#!/bin/bash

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
  CreateMembershipDto,
} from './dto/create-membership.dto.js';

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
      case 'CREDIT_PACK':
        remainingCredits =
          product.credits ?? 0;

        if (product.validityDays) {
          expiresAt =
            new Date(startsAt);

          expiresAt.setDate(
            expiresAt.getDate()
            + product.validityDays,
          );
        }

        break;

      case 'PERIOD_MEMBERSHIP':
      case 'FLEX_MEMBERSHIP':
      case 'UNLIMITED_MEMBERSHIP':
        if (product.validityDays) {
          expiresAt =
            new Date(startsAt);

          expiresAt.setDate(
            expiresAt.getDate()
            + product.validityDays,
          );
        }

        break;
    }

    const membership =
      this.membershipsRepository.create({
        tenantId,

        userId:
          dto.userId,

        membershipProductId:
          dto.membershipProductId,

        startsAt,

        expiresAt,

        remainingCredits,

        status: 'ACTIVE',
      });

    return this.membershipsRepository.save(
      membership,
    );
  }
}
EOT

echo ""
echo "✅ Membership product driven creation enabled"
echo ""
