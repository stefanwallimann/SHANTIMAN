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
