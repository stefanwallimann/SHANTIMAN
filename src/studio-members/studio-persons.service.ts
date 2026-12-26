import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { admitToStudio } from '../courses/studio-membership.js';
import { User } from '../users/entities/user.entity.js';
import type { StudioPersonDto } from './dto/studio-person.dto.js';
import { StudioPerson } from './entities/studio-person.entity.js';

/** Details of members, and people without login, maintained by the owners. */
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

  /** Details nobody has recorded yet are null. */
  async findOne(tenantId: string, userId: string) {
    const { user, hasLogin } = await this.findMember(
      this.dataSource.manager, tenantId, userId,
    );
    const person = await this.dataSource.manager.findOneBy(
      StudioPerson, { tenantId, userId },
    );
    return {
      userId,
      hasLogin,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email ?? person?.email ?? null,
      phone: person?.phone ?? null,
      street: person?.street ?? null,
      zipCode: person?.zipCode ?? null,
      city: person?.city ?? null,
      remarks: person?.remarks ?? null,
      ahvNumber: person?.ahvNumber ?? null,
      healthInsurer: person?.healthInsurer ?? null,
      insuranceNumber: person?.insuranceNumber ?? null,
    };
  }

  /** Name and email of an account belong to its user and stay unchanged. */
  async update(
    tenantId: string, userId: string, dto: StudioPersonDto,
  ): Promise<void> {
    await this.dataSource.transaction(async manager => {
      const { hasLogin } = await this.findMember(manager, tenantId, userId);
      if (!hasLogin) {
        await manager.update(
          User, { id: userId, managedByTenantId: tenantId },
          { firstName: dto.firstName, lastName: dto.lastName },
        );
      }
      await manager.upsert(StudioPerson, {
        userId, tenantId, ...this.details(dto),
        ...(hasLogin && { email: null }),
      }, ['tenantId', 'userId']);
    });
  }

  /** Active plain members, the same people as in the list of members. */
  private async findMember(
    manager: EntityManager, tenantId: string, userId: string,
  ): Promise<{ user: User; hasLogin: boolean }> {
    const [member]: Array<{ hasLogin: boolean }> = await manager.query(
      `SELECT u.managed_by_tenant_id IS NULL AS "hasLogin"
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id AND u.deleted_at IS NULL
       WHERE tu.tenant_id = $1 AND tu.user_id = $2 AND tu.status = 'ACTIVE'
         AND NOT EXISTS (
           SELECT 1 FROM tenant_user_roles tur
           INNER JOIN roles r ON r.id = tur.role_id
           WHERE tur.tenant_id = tu.tenant_id AND tur.user_id = tu.user_id
             AND r.is_system_role
             AND r.name IN ('BUSINESS_OWNER', 'STAFF_MEMBER')
         )`,
      [tenantId, userId],
    );
    if (!member) throw new NotFoundException('Person not found');
    const user = await manager.findOneByOrFail(User, { id: userId });
    return { user, hasLogin: member.hasLogin };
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
