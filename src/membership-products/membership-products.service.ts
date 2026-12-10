import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { MembershipProduct }
  from '../memberships/entities/membership-product.entity.js';

import { CreateMembershipProductDto }
  from './dto/create-membership-product.dto.js';

@Injectable()
export class MembershipProductsService {
  constructor(
    @InjectRepository(
      MembershipProduct,
    )
    private readonly repository:
      Repository<MembershipProduct>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
      },
      order: {
        name: 'ASC',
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
    dto: CreateMembershipProductDto,
    tenantId: string,
  ) {
    const entity =
      this.repository.create({
        ...dto,
        tenantId,
      });

    return this.repository.save(
      entity,
    );
  }
}
