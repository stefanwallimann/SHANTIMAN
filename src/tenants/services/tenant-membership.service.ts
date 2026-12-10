import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { TenantUser }
  from '../entities/tenant-user.entity.js';

@Injectable()
export class TenantMembershipService {
  constructor(
    @InjectRepository(TenantUser)
    private readonly tenantUsersRepository:
      Repository<TenantUser>,
  ) {}

  async findPrimaryTenant(
    userId: string,
  ) {
    return this.tenantUsersRepository.findOne({
      where: {
        userId,
      },
    });
  }
}
