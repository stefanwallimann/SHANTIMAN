import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  In,
  Repository,
} from 'typeorm';

import {
  TenantUserRole,
} from '../tenants/entities/tenant-user-role.entity.js';

import {
  Role,
} from '../roles/entities/role.entity.js';

@Injectable()
export class TenantRoleResolverService {
  constructor(
    @InjectRepository(TenantUserRole)
    private readonly tenantRoles:
      Repository<TenantUserRole>,

    @InjectRepository(Role)
    private readonly roles:
      Repository<Role>,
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

    const tenantRoles = roles.filter(
      role => {
        if (!assignedRoleIds.has(role.id)) {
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

    return {
      roles: tenantRoles.map(
        role => role.name,
      ),
      permissions,
    };
  }
}
