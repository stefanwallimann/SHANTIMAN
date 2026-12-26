import {
  ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { admitToStudio } from '../courses/studio-membership.js';
import { contactDetails } from '../users/dto/contact-details.dto.js';
import { UserDetails } from '../users/entities/user-details.entity.js';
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
        userId, tenantId, ...this.record(dto),
      });
      return { userId };
    });
  }

  /** Details that are not known yet are null. */
  async findOne(tenantId: string, userId: string) {
    const { user, hasLogin } = await this.findMember(
      this.dataSource.manager, tenantId, userId,
    );
    const { manager } = this.dataSource;
    const person = await manager.findOneBy(StudioPerson, { tenantId, userId });
    const details = hasLogin
      ? await manager.findOneBy(UserDetails, { userId }) : person;
    return {
      userId,
      hasLogin,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email ?? person?.email ?? null,
      remarks: person?.remarks ?? null,
      ...contactDetails(details),
    };
  }

  /** Only people without login; everybody else maintains the own profile. */
  async update(
    tenantId: string, userId: string, dto: StudioPersonDto,
  ): Promise<void> {
    await this.dataSource.transaction(async manager => {
      const { hasLogin } = await this.findMember(manager, tenantId, userId);
      if (hasLogin) {
        throw new ForbiddenException('Members maintain their own details');
      }
      await manager.update(
        User, { id: userId, managedByTenantId: tenantId },
        { firstName: dto.firstName, lastName: dto.lastName },
      );
      await manager.update(
        StudioPerson, { tenantId, userId }, this.record(dto),
      );
    });
  }

  /** Internal notes of the studio, for every plain member. */
  async updateRemarks(
    tenantId: string, userId: string, remarks: string | null,
  ): Promise<void> {
    await this.findMember(this.dataSource.manager, tenantId, userId);
    await this.dataSource.manager.upsert(
      StudioPerson, { tenantId, userId, remarks }, ['tenantId', 'userId'],
    );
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

  private record(dto: StudioPersonDto) {
    return {
      email: dto.email, remarks: dto.remarks ?? null, ...contactDetails(dto),
    };
  }
}
