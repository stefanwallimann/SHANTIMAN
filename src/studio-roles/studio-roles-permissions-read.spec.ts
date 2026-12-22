import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { StudioRolesService } from './studio-roles.service.js';

describe('StudioRoles permission read security', () => {
  let service: StudioRolesService;
  let roles: any;
  let assignments: any;

  const tenantId = 'tenant-a';
  const actorId = 'owner-1';
  const roleId = 'studio-role-1';

  const ownerRole = {
    id: 'owner-role',
    name: 'BUSINESS_OWNER',
    tenantId: null,
    isSystemRole: true,
  };

  beforeEach(() => {
    roles = {
      findOne: vi.fn(),
    };

    assignments = {
      findOne: vi.fn(),
    };

    roles.findOne.mockResolvedValue(ownerRole);

    assignments.findOne.mockResolvedValue({
      tenantId,
      userId: actorId,
      roleId: ownerRole.id,
    });

    service = new StudioRolesService(
      roles,
      assignments,
      {} as any,
      {} as any,
    );
  });

  it('allows BUSINESS_OWNER to read own role permissions', async () => {
    const permission = {
      id: 'permission-1',
      name: 'courses.manage_studio',
      isStudioDelegable: true,
    };

    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce({
        id: roleId,
        tenantId,
        isSystemRole: false,
        permissions: [permission],
      });

    const result = await service.getPermissions(
      tenantId,
      actorId,
      roleId,
    );

    expect(result).toEqual([permission]);

    expect(roles.findOne).toHaveBeenLastCalledWith({
      where: {
        id: roleId,
        tenantId,
        isSystemRole: false,
      },
      relations: {
        permissions: true,
      },
    });
  });

  it('rejects unauthorized user', async () => {
    assignments.findOne.mockResolvedValue(null);

    await expect(
      service.getPermissions(tenantId, 'member-1', roleId),
    ).rejects.toThrow(ForbiddenException);

    expect(roles.findOne).toHaveBeenCalledTimes(1);
  });

  it('rejects foreign studio role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    await expect(
      service.getPermissions(tenantId, actorId, 'foreign-role'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects system role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    await expect(
      service.getPermissions(tenantId, actorId, 'system-role'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects missing role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    await expect(
      service.getPermissions(tenantId, actorId, 'missing-role'),
    ).rejects.toThrow(NotFoundException);
  });

  it('returns empty permissions for unassigned role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce({
        id: roleId,
        tenantId,
        isSystemRole: false,
        permissions: [],
      });

    await expect(
      service.getPermissions(tenantId, actorId, roleId),
    ).resolves.toEqual([]);
  });
});
