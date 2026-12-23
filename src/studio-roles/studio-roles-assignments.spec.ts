import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { StudioRolesService } from './studio-roles.service.js';
import { Role } from '../roles/entities/role.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';

describe('StudioRoles individual role assignments', () => {
  let service: StudioRolesService;
  let manager: any;
  let dataSource: any;
  let roles: any;
  let assignments: any;
  let queryBuilder: any;

  const tenantId = 'tenant-a';
  const actorId = 'owner-1';
  const targetId = 'staff-1';
  const roleId = 'custom-role-1';

  const ownerRole = {
    id: 'owner-role',
    name: 'BUSINESS_OWNER',
    tenantId: null,
    isSystemRole: true,
  };

  const staffRole = {
    id: 'staff-role',
    name: 'STAFF_MEMBER',
    tenantId: null,
    isSystemRole: true,
  };

  const customRole = {
    id: roleId,
    tenantId,
    isSystemRole: false,
    name: 'EMPFANG',
  };

  beforeEach(() => {
    queryBuilder = {
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue({
        tenantId,
        userId: targetId,
        roleId: staffRole.id,
      }),
    };

    manager = {
      findOne: vi.fn(),
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
      insert: vi.fn(),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };

    manager.findOne.mockImplementation(async (entity: unknown, options: any) => {
      if (entity === Role) {
        if (options.where?.name === 'BUSINESS_OWNER') return ownerRole;
        if (options.where?.name === 'STAFF_MEMBER') return staffRole;
        if (options.where?.id === roleId) return customRole;
        return null;
      }

      if (entity === TenantUserRole) {
        if (options.where?.roleId === ownerRole.id) {
          return { tenantId, userId: actorId, roleId: ownerRole.id };
        }
        return null;
      }

      return null;
    });

    dataSource = {
      transaction: vi.fn(async (callback: (manager: any) => Promise<any>) =>
        callback(manager)),
    };

    roles = { find: vi.fn(), findOne: vi.fn().mockResolvedValue(ownerRole) };
    assignments = {
      find: vi.fn(),
      findOne: vi.fn().mockResolvedValue({
        tenantId,
        userId: actorId,
        roleId: ownerRole.id,
      }),
    };

    service = new StudioRolesService(
      roles, assignments, {} as any, dataSource,
    );
  });

  it('assigns custom role to STAFF_MEMBER', async () => {
    await service.assignRole(tenantId, actorId, targetId, roleId);

    expect(manager.insert).toHaveBeenCalledWith(
      TenantUserRole,
      { tenantId, userId: targetId, roleId },
    );
  });

  it('rejects unauthorized actor', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.assignRole(tenantId, actorId, targetId, roleId),
    ).rejects.toThrow(ForbiddenException);

    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('rejects foreign custom role', async () => {
    await expect(
      service.assignRole(tenantId, actorId, targetId, 'foreign'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects target without STAFF_MEMBER', async () => {
    queryBuilder.getOne.mockResolvedValue(null);

    await expect(
      service.assignRole(tenantId, actorId, targetId, roleId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects duplicate assignment', async () => {
    manager.findOne.mockImplementation(async (entity: unknown, options: any) => {
      if (entity === Role) {
        if (options.where?.name === 'BUSINESS_OWNER') return ownerRole;
        if (options.where?.name === 'STAFF_MEMBER') return staffRole;
        return customRole;
      }

      if (entity === TenantUserRole) {
        return { tenantId, userId: targetId, roleId };
      }

      return null;
    });

    await expect(
      service.assignRole(tenantId, actorId, targetId, roleId),
    ).rejects.toThrow(ConflictException);
  });

  it('revokes only selected custom role', async () => {
    await service.revokeRole(tenantId, actorId, targetId, roleId);

    expect(manager.delete).toHaveBeenCalledWith(
      TenantUserRole,
      { tenantId, userId: targetId, roleId },
    );
  });

  it('rejects missing role assignment on revoke', async () => {
    manager.delete.mockResolvedValue({ affected: 0 });

    await expect(
      service.revokeRole(tenantId, actorId, targetId, roleId),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects unauthorized revoke', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.revokeRole(tenantId, actorId, targetId, roleId),
    ).rejects.toThrow(ForbiddenException);

    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('lists only own tenant custom roles', async () => {
    assignments.find.mockResolvedValue([
      { tenantId, userId: targetId, roleId },
    ]);

    roles.find.mockResolvedValue([customRole]);

    const result = await service.getAssignedRoles(
      tenantId, actorId, targetId,
    );

    expect(result).toEqual([customRole]);

    expect(roles.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId,
          isSystemRole: false,
        }),
      }),
    );
  });

  it('returns empty list when no roles assigned', async () => {
    assignments.find.mockResolvedValue([]);

    await expect(
      service.getAssignedRoles(tenantId, actorId, targetId),
    ).resolves.toEqual([]);
  });
});
