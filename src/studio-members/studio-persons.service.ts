import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { admitToStudio } from '../courses/studio-membership.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { User } from '../users/entities/user.entity.js';
import type { StudioPersonDto } from './dto/studio-person.dto.js';
import { StudioPerson } from './entities/studio-person.entity.js';

/** People without login: recorded and maintained by the owners. */
@Injectable()
export class StudioPersonsService {
  constructor(private readonly dataSource: DataSource) {}

  async create(
    tenantId: string, dto: StudioPersonDto,
  ): Promise<{ userId: string }> {
    return this.dataSource.transaction(async manager => {
      const { identifiers } = await manager.insert(User, {
        firstName: dto.firstName,
        lastName: dto.lastName,
        managedByTenantId: tenantId,
      });
      const userId = identifiers[0].id as string;
      await admitToStudio(manager, tenantId, userId);
      await manager.insert(StudioPerson, {
        userId, tenantId, ...this.details(dto),
      });
      return { userId };
    });
  }

  async findOne(tenantId: string, userId: string) {
    const person = await this.find(this.dataSource.manager, tenantId, userId);
    const user = await this.dataSource.manager.findOneByOrFail(
      User, { id: userId },
    );
    const { tenantId: _tenantId, ...details } = person;
    return { firstName: user.firstName, lastName: user.lastName, ...details };
  }

  async update(
    tenantId: string, userId: string, dto: StudioPersonDto,
  ): Promise<void> {
    await this.dataSource.transaction(async manager => {
      await this.find(manager, tenantId, userId);
      await manager.update(
        User, { id: userId, managedByTenantId: tenantId },
        { firstName: dto.firstName, lastName: dto.lastName },
      );
      await manager.update(
        StudioPerson, { userId, tenantId }, this.details(dto),
      );
    });
  }

  /** Only while the person belongs to the studio. */
  private async find(
    manager: EntityManager, tenantId: string, userId: string,
  ): Promise<StudioPerson> {
    const person = await manager.existsBy(
      TenantUser, { tenantId, userId, status: 'ACTIVE' },
    ) && await manager.findOneBy(StudioPerson, { tenantId, userId });
    if (!person) throw new NotFoundException('Person not found');
    return person;
  }

  private details(dto: StudioPersonDto) {
    return {
      email: dto.email,
      phone: dto.phone,
      street: dto.street,
      zipCode: dto.zipCode,
      city: dto.city,
      remarks: dto.remarks ?? null,
      ahvNumber: dto.ahvNumber ?? null,
      healthInsurer: dto.healthInsurer ?? null,
      insuranceNumber: dto.insuranceNumber ?? null,
    };
  }
}
