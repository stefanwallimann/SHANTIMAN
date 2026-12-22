import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { StudioRolesService } from './studio-roles.service.js';

describe('StudioRoles read/update security', () => {
  let service: StudioRolesService;
  let roles: any;
  let assignments: any;
  let permissions: any;
  let dataSource: any;

  const tenantId = 'tenant-a';
  const actorId = 'owner-1';
  const ownerRole = { id: 'owner-role' };

  beforeEach(() => {
    roles = {
      findOne: vi.fn(),
      save: vi.fn(),
    };
    dataSource = { transaction: vi.fn() };

    permissions = { findOne: vi.fn(), find: vi.fn() };

    assignments = { findOne: vi.fn() };

    roles.findOne.mockResolvedValue(ownerRole);
    assignments.findOne.mockResolvedValue({ roleId: 'owner-role' });

    service = new StudioRolesService(roles, assignments, permissions, dataSource);
  });

  it('reads own role', async () => {
    const role = { id: 'role-1', tenantId, isSystemRole: false };
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(role);

    expect(await service.findOne(tenantId, actorId, 'role-1'))
      .toEqual(role);
  });

  it('rejects foreign role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    await expect(service.findOne(tenantId, actorId, 'foreign'))
      .rejects.toThrow(NotFoundException);
  });

  it('rejects system role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    await expect(service.findOne(tenantId, actorId, 'system'))
      .rejects.toThrow(NotFoundException);
  });

  it('updates own role', async () => {
    const role = { id: 'role-1', name: 'OLD', tenantId, isSystemRole: false };
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(role);
    roles.save.mockImplementation(async (v: unknown) => v);

    const result = await service.update(
      tenantId, actorId, 'role-1',
      { name: ' NEW ', description: 'Updated' },
    );

    expect(result.name).toBe('NEW');
    expect(result.description).toBe('Updated');
  });

  it('rejects unauthorized update', async () => {
    assignments.findOne.mockResolvedValue(null);

    await expect(service.update(
      tenantId, 'member-1', 'role-1', { name: 'NEW' },
    )).rejects.toThrow(ForbiddenException);

    expect(roles.save).not.toHaveBeenCalled();
  });

  it('maps duplicate name to conflict', async () => {
    const role = { id: 'role-1', name: 'OLD', tenantId, isSystemRole: false };
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(role);
    roles.save.mockRejectedValue({ driverError: { code: '23505' } });

    await expect(service.update(
      tenantId, actorId, 'role-1', { name: 'DUPLICATE' },
    )).rejects.toThrow(ConflictException);
  });

  it('rejects empty update name', async () => {
    const role = { id: 'role-1', name: 'OLD', tenantId, isSystemRole: false };
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(role);

    await expect(service.update(
      tenantId, actorId, 'role-1', { name: '   ' },
    )).rejects.toThrow(ConflictException);
  });
});
