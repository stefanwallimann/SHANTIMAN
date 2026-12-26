import { randomBytes } from 'node:crypto';

import {
  ConflictException, ForbiddenException, Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';

import { Role } from '../roles/entities/role.entity.js';
import { TenantSettings } from '../tenants/entities/tenant-settings.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { RegisterStudioDto } from './dto/register-studio.dto.js';

type Queryable = Pick<EntityManager, 'query'>;

/**
 * Registration of a studio by a user who already has an account. A SUPER_ADMIN
 * turns it on for the platform and approves every studio. Invitations
 * (tenant-registration) work independently of this switch.
 */
@Injectable()
export class StudioRegistrationService {
  constructor(private readonly db: DataSource) {}

  async isEnabled(db: Queryable = this.db): Promise<boolean> {
    const rows: Array<{ enabled: boolean }> = await db.query(
      'SELECT studio_registration_enabled AS enabled FROM platform_settings',
    );
    return rows[0]?.enabled === true;
  }

  async setEnabled(enabled: boolean): Promise<void> {
    await this.db.query(
      `INSERT INTO platform_settings (id, studio_registration_enabled)
       VALUES (true, $1)
       ON CONFLICT (id) DO UPDATE
       SET studio_registration_enabled = excluded.studio_registration_enabled,
           updated_at = now()`,
      [enabled],
    );
  }

  async status(userId: string) {
    return {
      enabled: await this.isEnabled(),
      waitingStudio: await this.findWaitingStudio(this.db, userId),
    };
  }

  async register(
    userId: string, { website, ...details }: RegisterStudioDto,
  ): Promise<{ tenantId: string }> {
    return this.db.transaction(async manager => {
      if (!(await this.isEnabled(manager))) {
        throw new ForbiddenException('Studio registration is turned off');
      }
      // Two requests of the same user must not both find no waiting studio.
      await manager.query(
        'SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId],
      );
      if (await this.findWaitingStudio(manager, userId)) {
        throw new ConflictException('A studio is already waiting for approval');
      }
      const role = await manager.findOneBy(Role, {
        name: 'BUSINESS_OWNER', isSystemRole: true, tenantId: IsNull(),
      });
      if (!role) {
        throw new InternalServerErrorException('BUSINESS_OWNER role missing');
      }

      const { id: tenantId } = await manager.save(manager.create(Tenant, {
        ...details,
        email: details.email.toLowerCase(),
        website: website ?? undefined,
        slug: `studio-${randomBytes(16).toString('hex')}`,
        onboardingStatus: 'WAITING_FOR_APPROVAL',
        isActive: false,
      }));
      await manager.insert(TenantSettings, { tenantId });
      await manager.insert(TenantUser, { tenantId, userId });
      await manager.insert(TenantUserRole, {
        tenantId, userId, roleId: role.id, ownerRank: 'PRIMARY',
      });
      return { tenantId };
    });
  }

  /** Name of the studio the user owns that nobody has decided about yet. */
  private async findWaitingStudio(
    db: Queryable, userId: string,
  ): Promise<string | null> {
    const rows: Array<{ name: string }> = await db.query(
      `SELECT t.name FROM tenants t
       INNER JOIN tenant_user_roles tur ON tur.tenant_id = t.id
       INNER JOIN roles r ON r.id = tur.role_id AND r.is_system_role
       WHERE tur.user_id = $1 AND r.name = 'BUSINESS_OWNER'
         AND t.onboarding_status = 'WAITING_FOR_APPROVAL'
       ORDER BY t.created_at LIMIT 1`,
      [userId],
    );
    return rows[0]?.name ?? null;
  }
}
