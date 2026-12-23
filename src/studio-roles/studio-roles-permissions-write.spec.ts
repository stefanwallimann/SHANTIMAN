import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { StudioRolesService } from './studio-roles.service.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

describe('StudioRoles permission write security', () => {
  let service: StudioRolesService;
  let manager: any;
  let dataSource: any;
  let queryBuilder: any;

  const tenantId = 'tenant-a';
  const actorId = 'owner-1';
  const roleId = 'studio-role-1';

  const ownerRole = {
    id: 'owner-role',
    name: 'BUSINESS_OWNER',
    isSystemRole: true,
    tenantId: null,
  };

  const studioRole = {
    id: roleId,
    tenantId,
    isSystemRole: false,
    permissions: [],
  };

  const delegablePermission = {
    id: 'permission-1',
    name: 'courses.manage_studio',
    isStudioDelegable: true,
  };

  beforeEach(() => {
    queryBuilder = {
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue({ ...studioRole }),
    };

    manager = {
      findOne: vi.fn(),
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
      save: vi.fn(async (_entity: unknown, value: unknown) => value),
    };

    manager.findOne.mockImplementation(async (entity: unknown, options: any) => {
      if (entity === Role && options.where?.name === 'BUSINESS_OWNER') {
        return ownerRole;
      }

      if (entity === Permission) {
        return options.where?.id === delegablePermission.id &&
          options.where?.isStudioDelegable === true
          ? delegablePermission
          : null;
      }

      if (entity === Role) {
        return { ...studioRole };
      }

      return { tenantId, userId: actorId, roleId: ownerRole.id };
    });

    dataSource = {
      transaction: vi.fn(async (callback: (manager: any) => Promise<any>) =>
        callback(manager)),
    };

    service = new StudioRolesService(
      {} as any,
      {} as any,
      {} as any,
      dataSource,
    );
  });

  it('assigns a delegable permission transactionally', async () => {
    const result = await service.setPermissions(
      tenantId, actorId, roleId, [delegablePermission.id],
    );

    expect(result).toEqual([delegablePermission]);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(queryBuilder.setLock).toHaveBeenCalledWith('pessimistic_write');
    expect(manager.save).toHaveBeenCalledWith(
      Role,
      expect.objectContaining({
        permissions: [delegablePermission],
      }),
    );
  });

  it('rejects unauthorized BUSINESS_OWNER', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.setPermissions(tenantId, actorId, roleId, []),
    ).rejects.toThrow(ForbiddenException);

    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects foreign studio role', async () => {
    queryBuilder.getOne.mockResolvedValue(null);

    await expect(
      service.setPermissions(tenantId, actorId, 'foreign-role', []),
    ).rejects.toThrow(NotFoundException);

    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects system role', async () => {
    queryBuilder.getOne.mockResolvedValue(null);

    await expect(
      service.setPermissions(tenantId, actorId, 'system-role', []),
    ).rejects.toThrow(NotFoundException);

    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects non-delegable permission', async () => {
    await expect(
      service.setPermissions(tenantId, actorId, roleId, ['forbidden']),
    ).rejects.toThrow(ForbiddenException);

    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects duplicate permission IDs', async () => {
    await expect(
      service.setPermissions(
        tenantId, actorId, roleId,
        [delegablePermission.id, delegablePermission.id],
      ),
    ).rejects.toThrow(ConflictException);

    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('allows empty permission list', async () => {
    const result = await service.setPermissions(
      tenantId, actorId, roleId, [],
    );

    expect(result).toEqual([]);
    expect(manager.save).toHaveBeenCalledWith(
      Role,
      expect.objectContaining({ permissions: [] }),
    );
  });

  it('propagates transaction write failure', async () => {
    manager.save.mockRejectedValue(new Error('write failed'));

    await expect(
      service.setPermissions(
        tenantId, actorId, roleId, [delegablePermission.id],
      ),
    ).rejects.toThrow('write failed');
  });
});
