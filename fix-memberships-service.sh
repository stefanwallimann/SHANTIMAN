#!/bin/bash

cat > src/memberships/memberships.service.ts <<'EOT'
import { Injectable } from '@nestjs/common';

import { InjectRepository }
  from '@nestjs/typeorm';

import { Repository }
  from 'typeorm';

import { Membership }
  from './entities/membership.entity.js';

import { CreateMembershipDto }
  from './dto/create-membership.dto.js';

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(
      Membership,
    )
    private readonly repository:
      Repository<Membership>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.repository.find({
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
    return this.repository.findOne({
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
    const membership =
      this.repository.create({
        tenantId,

        userId:
          dto.userId,

        membershipProductId:
          dto.membershipProductId,

        startsAt:
          new Date(
            dto.startsAt,
          ),

        expiresAt:
          dto.expiresAt
            ? new Date(
                dto.expiresAt,
              )
            : undefined,

        status: 'ACTIVE',
      });

    return this.repository.save(
      membership,
    );
  }
}
EOT

echo ""
echo "✅ memberships.service.ts fixed"
echo ""
