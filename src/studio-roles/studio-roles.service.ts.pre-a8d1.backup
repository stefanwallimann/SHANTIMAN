import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
  IsNull,
  DataSource,
  In,
} from 'typeorm';

import {
  Role,
} from '../roles/entities/role.entity.js';

import { Permission }
  from '../permissions/entities/permission.entity.js';

import {
  TenantUserRole,
} from '../tenants/entities/tenant-user-role.entity.js';

import {
  CreateStudioRoleDto,
} from './dto/create-studio-role.dto.js';

import { UpdateStudioRoleDto } from './dto/update-studio-role.dto.js';

@Injectable()
export class StudioRolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roles:
      Repository<Role>,

    @InjectRepository(TenantUserRole)
    private readonly assignments:
      Repository<TenantUserRole>,

    @InjectRepository(Permission)
    private readonly permissions:
      Repository<Permission>,

    private readonly dataSource: DataSource,
  ) {}

  async assertBusinessOwner(
    tenantId: string,
    actorUserId: string,
  ): Promise<void> {
    const ownerRole = await this.roles.findOne({
      where: {
        name: 'BUSINESS_OWNER',
        isSystemRole: true,
        tenantId: IsNull(),
      },
    });

    if (!ownerRole) {
      throw new ForbiddenException(
        'Business owner role missing',
      );
    }

    const assignment =
      await this.assignments.findOne({
        where: {
          tenantId,
          userId: actorUserId,
          roleId: ownerRole.id,
        },
      });

    if (!assignment) {
      throw new ForbiddenException(
        'Business owner access required',
      );
    }
  }

  async findAll(
    tenantId: string,
    actorUserId: string,
  ): Promise<Role[]> {
    await this.assertBusinessOwner(
      tenantId,
      actorUserId,
    );

    return this.roles.find({
      where: {
        tenantId,
        isSystemRole: false,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async create(
    tenantId: string,
    actorUserId: string,
    dto: CreateStudioRoleDto,
  ): Promise<Role> {
    await this.assertBusinessOwner(
      tenantId,
      actorUserId,
    );

    const name = dto.name.trim();

    if (!name) {
      throw new ConflictException(
        'Role name required',
      );
    }

    const existing = await this.roles.findOne({
      where: {
        tenantId,
        name,
        isSystemRole: false,
      },
    });

    if (existing) {
      throw new ConflictException(
        'Studio role already exists',
      );
    }

    const role = this.roles.create({
      name,
      description: dto.description,
      tenantId,
      isSystemRole: false,
    });

    try {
      return await this.roles.save(role);
    } catch (error: unknown) {
      const driverError =
        (error as {
          driverError?: {
            code?: string;
          };
        })?.driverError;

      if (driverError?.code === '23505') {
        throw new ConflictException(
          'Studio role already exists',
        );
      }

      throw error;
    }
  }

  async findOne(
    tenantId: string,
    actorUserId: string,
    roleId: string,
  ): Promise<Role> {
    await this.assertBusinessOwner(tenantId, actorUserId);

    const role = await this.roles.findOne({
      where: {
        id: roleId,
        tenantId,
        isSystemRole: false,
      },
    });

    if (!role) {
      throw new NotFoundException('Studio role not found');
    }

    return role;
  }

  async update(
    tenantId: string,
    actorUserId: string,
    roleId: string,
    dto: UpdateStudioRoleDto,
  ): Promise<Role> {
    const role = await this.findOne(
      tenantId,
      actorUserId,
      roleId,
    );

    if (dto.name !== undefined) {
      const name = dto.name.trim();

      if (!name) {
        throw new ConflictException('Role name required');
      }

      role.name = name;
    }

    if (dto.description !== undefined) {
      role.description = dto.description;
    }

    try {
      return await this.roles.save(role);
    } catch (error: unknown) {
      const driverError = (
        error as { driverError?: { code?: string } }
      )?.driverError;

      if (driverError?.code === '23505') {
        throw new ConflictException(
          'Studio role already exists',
        );
      }

      throw error;
    }
  }

  async getPermissions(
    tenantId: string,
    actorUserId: string,
    roleId: string,
  ): Promise<Permission[]> {
    await this.assertBusinessOwner(
      tenantId,
      actorUserId,
    );

    const role = await this.roles.findOne({
      where: {
        id: roleId,
        tenantId,
        isSystemRole: false,
      },
      relations: {
        permissions: true,
      },
    });

    if (!role) {
      throw new NotFoundException(
        'Studio role not found',
      );
    }

    return role.permissions ?? [];
  }

  async setPermissions(
    tenantId: string,
    actorUserId: string,
    roleId: string,
    permissionIds: string[],
  ): Promise<Permission[]> {
    if (!Array.isArray(permissionIds)) {
      throw new ConflictException(
        'Permission IDs must be an array',
      );
    }

    const uniqueIds = [...new Set(permissionIds)];

    if (uniqueIds.length !== permissionIds.length) {
      throw new ConflictException(
        'Duplicate permission IDs',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const ownerRole = await manager.findOne(Role, {
        where: {
          name: 'BUSINESS_OWNER',
          isSystemRole: true,
          tenantId: IsNull(),
        },
      });

      if (!ownerRole) {
        throw new ForbiddenException(
          'Business owner role missing',
        );
      }

      const assignment = await manager.findOne(
        TenantUserRole,
        {
          where: {
            tenantId,
            userId: actorUserId,
            roleId: ownerRole.id,
          },
        },
      );

      if (!assignment) {
        throw new ForbiddenException(
          'Business owner access required',
        );
      }

      const role = await manager
        .createQueryBuilder(Role, 'role')
        .setLock('pessimistic_write')
        .where('role.id = :roleId', { roleId })
        .andWhere('role.tenantId = :tenantId', { tenantId })
        .andWhere('role.isSystemRole = false')
        .getOne();

      if (!role) {
        throw new NotFoundException(
          'Studio role not found',
        );
      }

      const selected: Permission[] = [];

      for (const id of uniqueIds) {
        const permission = await manager.findOne(
          Permission,
          {
            where: {
              id,
              isStudioDelegable: true,
            },
          },
        );

        if (!permission) {
          throw new ForbiddenException(
            'Permission is not studio delegable',
          );
        }

        selected.push(permission);
      }

      const current = await manager.findOne(Role, {
        where: {
          id: roleId,
          tenantId,
          isSystemRole: false,
        },
        relations: {
          permissions: true,
        },
      });

      if (!current) {
        throw new NotFoundException(
          'Studio role not found',
        );
      }

      current.permissions = selected;

      await manager.save(Role, current);

      return selected;
    });
  }


  async assignRole(
    tenantId: string,
    actorUserId: string,
    targetUserId: string,
    roleId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const owner = await manager.findOne(Role, {
        where: {
          name: 'BUSINESS_OWNER',
          tenantId: IsNull(),
          isSystemRole: true,
        },
      });

      if (!owner || !(await manager.findOne(TenantUserRole, {
        where: {
          tenantId,
          userId: actorUserId,
          roleId: owner.id,
        },
      }))) {
        throw new ForbiddenException(
          'Business owner access required',
        );
      }

      const role = await manager.findOne(Role, {
        where: {
          id: roleId,
          tenantId,
          isSystemRole: false,
        },
      });

      if (!role) {
        throw new NotFoundException('Studio role not found');
      }

      const staffRole = await manager.findOne(Role, {
        where: {
          name: 'STAFF_MEMBER',
          tenantId: IsNull(),
          isSystemRole: true,
        },
      });

      if (!staffRole) {
        throw new ForbiddenException(
          'STAFF_MEMBER role missing',
        );
      }

      const staff = await manager
        .createQueryBuilder(TenantUserRole, 'assignment')
        .setLock('pessimistic_write')
        .where('assignment.tenantId = :tenantId', { tenantId })
        .andWhere('assignment.userId = :targetUserId', {
          targetUserId,
        })
        .andWhere('assignment.roleId = :staffRoleId', {
          staffRoleId: staffRole.id,
        })
        .getOne();

      if (!staff) {
        throw new ForbiddenException(
          'Target must be STAFF_MEMBER of this studio',
        );
      }

      const existing = await manager.findOne(TenantUserRole, {
        where: {
          tenantId,
          userId: targetUserId,
          roleId,
        },
      });

      if (existing) {
        throw new ConflictException('Role already assigned');
      }

      try {
        await manager.insert(TenantUserRole, {
          tenantId,
          userId: targetUserId,
          roleId,
        });
      } catch (error: unknown) {
        const code = (
          error as { driverError?: { code?: string } }
        )?.driverError?.code;

        if (code === '23505') {
          throw new ConflictException('Role already assigned');
        }

        throw error;
      }
    });
  }

  async revokeRole(
    tenantId: string,
    actorUserId: string,
    targetUserId: string,
    roleId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const owner = await manager.findOne(Role, {
        where: {
          name: 'BUSINESS_OWNER',
          tenantId: IsNull(),
          isSystemRole: true,
        },
      });

      if (!owner || !(await manager.findOne(TenantUserRole, {
        where: {
          tenantId,
          userId: actorUserId,
          roleId: owner.id,
        },
      }))) {
        throw new ForbiddenException(
          'Business owner access required',
        );
      }

      const role = await manager.findOne(Role, {
        where: {
          id: roleId,
          tenantId,
          isSystemRole: false,
        },
      });

      if (!role) {
        throw new NotFoundException('Studio role not found');
      }

      const result = await manager.delete(TenantUserRole, {
        tenantId,
        userId: targetUserId,
        roleId: role.id,
      });

      if (result.affected !== 1) {
        throw new NotFoundException('Role assignment not found');
      }
    });
  }

  async getAssignedRoles(
    tenantId: string,
    actorUserId: string,
    targetUserId: string,
  ): Promise<Role[]> {
    await this.assertBusinessOwner(tenantId, actorUserId);

    const assignments = await this.assignments.find({
      where: {
        tenantId,
        userId: targetUserId,
      },
    });

    if (assignments.length === 0) {
      return [];
    }

    return this.roles.find({
      where: {
        id: In(assignments.map((a) => a.roleId)),
        tenantId,
        isSystemRole: false,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async remove(
    tenantId: string,
    actorUserId: string,
    roleId: string,
  ): Promise<void> {
    const role = await this.findOne(
      tenantId,
      actorUserId,
      roleId,
    );

    const assigned = await this.assignments.findOne({
      where: {
        tenantId,
        roleId: role.id,
      },
    });

    if (assigned) {
      throw new ConflictException(
        'Studio role is still assigned',
      );
    }

    try {
      const result = await this.roles.delete({
        id: role.id,
        tenantId,
        isSystemRole: false,
      });

      if (result.affected !== 1) {
        throw new NotFoundException(
          'Studio role not found',
        );
      }
    } catch (error: unknown) {
      const driverError = (
        error as { driverError?: { code?: string } }
      )?.driverError;

      if (driverError?.code === '23503') {
        throw new ConflictException(
          'Studio role is still referenced',
        );
      }

      throw error;
    }
  }
}
