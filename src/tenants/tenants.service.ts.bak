import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantLocation } from './entities/tenant-location.entity.js';
import { TenantStaff } from './entities/tenant-staff.entity.js';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,

    @InjectRepository(TenantSettings)
    private readonly settingsRepository:
      Repository<TenantSettings>,

    @InjectRepository(TenantLocation)
    private readonly locationsRepository:
      Repository<TenantLocation>,

    @InjectRepository(TenantStaff)
    private readonly staffRepository:
      Repository<TenantStaff>,
  ) {}

  async findAll() {
    return this.tenantsRepository.find();
  }

  async findOne(id: string) {
    return this.tenantsRepository.findOne({
      where: { id },
    });
  }

  async findSettings(
    tenantId: string,
  ) {
    return this.settingsRepository.findOne({
      where: {
        tenantId,
      },
    });
  }

  async findLocations(
    tenantId: string,
  ) {
    return this.locationsRepository.find({
      where: {
        tenantId,
      },
    });
  }

  async findStaff(
    tenantId: string,
  ) {
    return this.staffRepository.find({
      where: {
        tenantId,
      },
    });
  }
}
