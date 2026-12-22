import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import {
  StudioRolesService,
} from './studio-roles.service.js';

describe('M3-P1 StudioRolesService Security', () => {
  let service: StudioRolesService;
  let roles: any;
  let assignments: any;
  let permissions: any;
  let dataSource: any;

  const tenantId = 'tenant-a';
  const actorUserId = 'owner-1';

  const ownerRole = {
    id: 'owner-role',
    name: 'BUSINESS_OWNER',
    isSystemRole: true,
    tenantId: null,
  };

  beforeEach(() => {
    roles = {
      findOne: vi.fn(),
      find: vi.fn(),
      create: vi.fn(),
      save: vi.fn(),
    };

    dataSource = { transaction: vi.fn() };

    permissions = { findOne: vi.fn(), find: vi.fn() };

    assignments = {
      findOne: vi.fn(),
    };

    roles.findOne.mockResolvedValue(ownerRole);
    assignments.findOne.mockResolvedValue({
      tenantId,
      userId: actorUserId,
      roleId: ownerRole.id,
    });

    service = new StudioRolesService(
      roles,
      assignments,
      permissions,
      dataSource,
    );
  });

  it('allows valid BUSINESS_OWNER', async () => {
    await expect(
      service.assertBusinessOwner(
        tenantId,
        actorUserId,
      ),
    ).resolves.toBeUndefined();
  });

  it('rejects missing BUSINESS_OWNER role', async () => {
    roles.findOne.mockResolvedValue(null);

    await expect(
      service.assertBusinessOwner(
        tenantId,
        actorUserId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects user without owner assignment', async () => {
    assignments.findOne.mockResolvedValue(null);

    await expect(
      service.assertBusinessOwner(
        tenantId,
        actorUserId,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('scopes owner assignment to tenant and user', async () => {
    await service.assertBusinessOwner(
      tenantId,
      actorUserId,
    );

    expect(assignments.findOne).toHaveBeenCalledWith({
      where: {
        tenantId,
        userId: actorUserId,
        roleId: ownerRole.id,
      },
    });
  });

  it('lists only own custom roles', async () => {
    roles.find.mockResolvedValue([]);

    await service.findAll(
      tenantId,
      actorUserId,
    );

    expect(roles.find).toHaveBeenCalledWith({
      where: {
        tenantId,
        isSystemRole: false,
      },
      order: {
        name: 'ASC',
      },
    });
  });

  it('creates tenant-scoped custom role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    const created = {
      id: 'custom-role',
      name: 'EMPFANG',
      tenantId,
      isSystemRole: false,
    };

    roles.create.mockReturnValue(created);
    roles.save.mockResolvedValue(created);

    const result = await service.create(
      tenantId,
      actorUserId,
      {
        name: ' EMPFANG ',
      },
    );

    expect(roles.create).toHaveBeenCalledWith({
      name: 'EMPFANG',
      description: undefined,
      tenantId,
      isSystemRole: false,
    });

    expect(result).toEqual(created);
  });

  it('rejects duplicate custom role', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce({
        id: 'existing-role',
      });

    await expect(
      service.create(
        tenantId,
        actorUserId,
        { name: 'EMPFANG' },
      ),
    ).rejects.toThrow(ConflictException);

    expect(roles.save).not.toHaveBeenCalled();
  });

  it('rejects empty role name', async () => {
    await expect(
      service.create(
        tenantId,
        actorUserId,
        { name: '   ' },
      ),
    ).rejects.toThrow(ConflictException);

    expect(roles.save).not.toHaveBeenCalled();
  });

  it('does not create roles for unauthorized users', async () => {
    assignments.findOne.mockResolvedValue(null);

    await expect(
      service.create(
        tenantId,
        'member-1',
        { name: 'EMPFANG' },
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(roles.save).not.toHaveBeenCalled();
  });
  it('maps PostgreSQL unique violation to ConflictException', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    roles.create.mockReturnValue({
      name: 'EMPFANG',
      tenantId,
      isSystemRole: false,
    });

    roles.save.mockRejectedValue({
      driverError: {
        code: '23505',
      },
    });

    await expect(
      service.create(
        tenantId,
        actorUserId,
        { name: 'EMPFANG' },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('does not suppress unrelated database errors', async () => {
    roles.findOne
      .mockResolvedValueOnce(ownerRole)
      .mockResolvedValueOnce(null);

    roles.create.mockReturnValue({
      name: 'EMPFANG',
      tenantId,
      isSystemRole: false,
    });

    const dbError = new Error(
      'Database unavailable',
    );

    roles.save.mockRejectedValue(dbError);

    await expect(
      service.create(
        tenantId,
        actorUserId,
        { name: 'EMPFANG' },
      ),
    ).rejects.toBe(dbError);
  });

});
