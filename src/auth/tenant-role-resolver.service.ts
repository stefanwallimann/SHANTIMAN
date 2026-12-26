import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  In,
  IsNull,
  Repository,
} from 'typeorm';

import {
  TenantUserRole,
} from '../tenants/entities/tenant-user-role.entity.js';

import {
  Role,
} from '../roles/entities/role.entity.js';

import {
  Tenant,
} from '../tenants/entities/tenant.entity.js';

import {
  hasSelfService,
} from '../tenants/self-service.js';

@Injectable()
export class TenantRoleResolverService {
  constructor(
    @InjectRepository(TenantUserRole)
    private readonly tenantRoles:
      Repository<TenantUserRole>,

    @InjectRepository(Role)
    private readonly roles:
      Repository<Role>,

    @InjectRepository(Tenant)
    private readonly tenants:
      Repository<Tenant>,
  ) {}

  async resolve(
    tenantId: string,
    userId: string,
  ) {
    const assignments =
      await this.tenantRoles.find({
        where: {
          tenantId,
          userId,
        },
      });

    if (assignments.length === 0) {
      return {
        roles: [],
        permissions: [],
      };
    }

    const roleIds = [
      ...new Set(
        assignments.map(
          assignment => assignment.roleId,
        ),
      ),
    ];

    const assignedRoleIds = new Set(roleIds);

    const roles = await this.roles.find({
      where: {
        id: In(roleIds),
      },
      relations: {
        permissions: true,
      },
    });

    const allowedTenantRoles = new Set([
      'BUSINESS_OWNER',
      'STAFF_MEMBER',
      'TRAINER',
      'MEMBER',
      'GUEST_MEMBER',
    ]);

    const hasStaffMembership = roles.some(
      role =>
        assignedRoleIds.has(role.id) &&
        role.name === 'STAFF_MEMBER' &&
        role.isSystemRole === true &&
        role.tenantId === null,
    );

    const selfService = await hasSelfService(this.tenants, tenantId);

    const tenantRoles = roles.filter(
      role => {
        if (!assignedRoleIds.has(role.id)) {
          return false;
        }

        // Without self-service only owners and staff have access.
        if (
          !selfService &&
          ['MEMBER', 'GUEST_MEMBER'].includes(role.name)
        ) {
          return false;
        }

        if (role.isSystemRole === true) {
          return (
            role.tenantId === null &&
            allowedTenantRoles.has(role.name)
          );
        }

        if (role.isSystemRole === false) {
          return (
            role.tenantId === tenantId &&
            hasStaffMembership
          );
        }

        return false;
      },
    );

    const permissions = [
      ...new Set(
        tenantRoles.flatMap(
          role => {
            const rolePermissions =
              role.permissions ?? [];

            if (role.isSystemRole === true) {
              return rolePermissions.map(
                permission => permission.name,
              );
            }

            return rolePermissions
              .filter(
                permission =>
                  permission.isStudioDelegable === true,
              )
              .map(
                permission => permission.name,
              );
          },
        ),
      ),
    ];

    const roleNames = tenantRoles.map(
      role => role.name,
    );

    const tenant = await this.tenants.findOne({
      where: { id: tenantId },
    });

    if (tenant?.isActive !== true) {
      return this.resolveForInactiveTenant(
        tenant,
        roleNames,
      );
    }

    return {
      roles: roleNames,
      permissions,
    };
  }

  /**
   * Without an active studio BUSINESS_OWNER and MEMBER are plain MEMBERs.
   * All other roles have no access, and a rejected studio has none at all.
   */
  private async resolveForInactiveTenant(
    tenant: Tenant | null,
    roleNames: string[],
  ) {
    if (
      !tenant ||
      tenant.onboardingStatus === 'REJECTED' ||
      !roleNames.some(
        name => name === 'BUSINESS_OWNER' || name === 'MEMBER',
      )
    ) {
      return { roles: [], permissions: [] };
    }

    const memberRole = await this.roles.findOne({
      where: {
        name: 'MEMBER',
        isSystemRole: true,
        tenantId: IsNull(),
      },
      relations: { permissions: true },
    });

    return {
      roles: ['MEMBER'],
      permissions:
        memberRole?.permissions?.map(
          permission => permission.name,
        ) ?? [],
    };
  }
}
