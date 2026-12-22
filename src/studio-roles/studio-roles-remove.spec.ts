import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { StudioRolesService } from './studio-roles.service.js';

describe('StudioRoles remove security', () => {
  let service: StudioRolesService;
  let roles: any;
  let assignments: any;
  let permissions: any;
  let dataSource: any;

  const tenantId = 'tenant-a';
  const actorId = 'owner-1';
  const roleId = 'custom-1';

  const role = {
    id: roleId,
    tenantId,
    isSystemRole: false,
    name: 'CUSTOM',
  };

  beforeEach(() => {
    roles = {
      findOne: vi.fn(),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };

    dataSource = { transaction: vi.fn() };

    permissions = { findOne: vi.fn(), find: vi.fn() };

    assignments = {
      findOne: vi.fn(),
    };

    roles.findOne
      .mockResolvedValueOnce({ id: 'owner-role' })
      .mockResolvedValueOnce({ ...role });

    assignments.findOne
      .mockResolvedValueOnce({ roleId: 'owner-role' })
      .mockResolvedValueOnce(null);

    service = new StudioRolesService(roles, assignments, permissions, dataSource);
  });

  it('deletes an unassigned own role', async () => {
    await expect(
      service.remove(tenantId, actorId, roleId),
    ).resolves.toBeUndefined();

    expect(roles.delete).toHaveBeenCalledWith({
      id: roleId,
      tenantId,
      isSystemRole: false,
    });
  });

  it('rejects an assigned role', async () => {
    assignments.findOne
      .mockReset()
      .mockResolvedValueOnce({ roleId: 'owner-role' })
      .mockResolvedValueOnce({ roleId });

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow(ConflictException);

    expect(roles.delete).not.toHaveBeenCalled();
  });

  it('rejects a foreign tenant role', async () => {
    roles.findOne
      .mockReset()
      .mockResolvedValueOnce({ id: 'owner-role' })
      .mockResolvedValueOnce(null);

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow(NotFoundException);

    expect(roles.delete).not.toHaveBeenCalled();
  });

  it('rejects a system role', async () => {
    roles.findOne
      .mockReset()
      .mockResolvedValueOnce({ id: 'owner-role' })
      .mockResolvedValueOnce(null);

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow(NotFoundException);

    expect(roles.delete).not.toHaveBeenCalled();
  });

  it('rejects unauthorized users', async () => {
    assignments.findOne.mockReset().mockResolvedValue(null);

    await expect(
      service.remove(tenantId, 'member-1', roleId),
    ).rejects.toThrow(ForbiddenException);

    expect(roles.delete).not.toHaveBeenCalled();
  });

  it('maps FK violation 23503 to conflict', async () => {
    roles.delete.mockRejectedValue({
      driverError: { code: '23503' },
    });

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow(ConflictException);
  });

  it('propagates unrelated database errors', async () => {
    roles.delete.mockRejectedValue(new Error('DB failure'));

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow('DB failure');
  });

  it('does not delete without tenant scope', async () => {
    await service.remove(tenantId, actorId, roleId);

    expect(roles.delete).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        isSystemRole: false,
      }),
    );
  });

  it('rejects deletion affecting zero rows', async () => {
    roles.delete.mockResolvedValue({ affected: 0 });

    await expect(
      service.remove(tenantId, actorId, roleId),
    ).rejects.toThrow(NotFoundException);
  });
});
