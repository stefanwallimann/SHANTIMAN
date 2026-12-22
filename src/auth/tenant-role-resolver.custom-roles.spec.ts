import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  TenantRoleResolverService,
} from './tenant-role-resolver.service.js';

describe('M3-P1 Custom Studio Role Security', () => {
  let assignments: any;
  let roles: any;
  let resolver: TenantRoleResolverService;

  const tenantId = 'tenant-a';
  const userId = 'user-1';

  const staff = {
    id: 'staff-role',
    name: 'STAFF_MEMBER',
    isSystemRole: true,
    tenantId: null,
    permissions: [],
  };

  const customRole = {
    id: 'custom-role',
    name: 'EMPFANG',
    isSystemRole: false,
    tenantId: 'tenant-a',
    permissions: [
      {
        name: 'users.read',
        isStudioDelegable: true,
      },
    ],
  };

  beforeEach(() => {
    assignments = {
      find: vi.fn(),
    };

    roles = {
      find: vi.fn(),
    };

    resolver = new TenantRoleResolverService(
      assignments,
      roles,
    );
  });

  it('accepts a valid system role', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
    ]);

    roles.find.mockResolvedValue([staff]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.roles).toEqual([
      'STAFF_MEMBER',
    ]);
  });

  it('accepts own custom role with STAFF_MEMBER', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      customRole,
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.roles).toContain('EMPFANG');
    expect(result.permissions).toContain('users.read');
  });

  it('rejects foreign tenant custom roles', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'foreign-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      {
        ...customRole,
        id: 'foreign-role',
        tenantId: 'tenant-b',
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.roles).not.toContain('EMPFANG');
    expect(result.permissions).not.toContain('users.read');
  });

  it('rejects custom roles without STAFF_MEMBER', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      customRole,
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result).toEqual({
      roles: [],
      permissions: [],
    });
  });

  it('rejects SUPER_ADMIN in tenant context', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'platform-role' },
    ]);

    roles.find.mockResolvedValue([
      {
        id: 'platform-role',
        name: 'SUPER_ADMIN',
        isSystemRole: true,
        tenantId: null,
        permissions: [
          { name: 'platform.manage' },
        ],
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result).toEqual({
      roles: [],
      permissions: [],
    });
  });

  it('rejects invalid role classification', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'invalid-role' },
    ]);

    roles.find.mockResolvedValue([
      {
        id: 'invalid-role',
        name: 'INVALID',
        isSystemRole: true,
        tenantId: 'tenant-a',
        permissions: [
          { name: 'users.read' },
        ],
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.permissions).toEqual([]);
  });

  it('deduplicates permissions', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      {
        ...staff,
        permissions: [
          { name: 'users.read' },
        ],
      },
      customRole,
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.permissions).toEqual([
      'users.read',
    ]);
  });

  it('returns empty result without assignments', async () => {
    assignments.find.mockResolvedValue([]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result).toEqual({
      roles: [],
      permissions: [],
    });

    expect(roles.find).not.toHaveBeenCalled();
  });

  it('uses tenant and user scope', async () => {
    assignments.find.mockResolvedValue([]);

    await resolver.resolve(
      tenantId,
      userId,
    );

    expect(assignments.find).toHaveBeenCalledWith({
      where: {
        tenantId,
        userId,
      },
    });
  });
  it('rejects unassigned STAFF_MEMBER returned by repository', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      customRole,
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.roles).toEqual([]);
    expect(result.permissions).toEqual([]);
  });

  it('rejects unassigned custom role returned by repository', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      customRole,
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.roles).toEqual(['STAFF_MEMBER']);
    expect(result.permissions).toEqual([]);
  });

  it('rejects non-delegable custom permissions', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      {
        ...customRole,
        permissions: [
          {
            name: 'roles.manage',
            isStudioDelegable: false,
          },
        ],
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.permissions).not.toContain(
      'roles.manage',
    );
  });

  it('accepts explicitly delegable permissions', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      {
        ...customRole,
        permissions: [
          {
            name: 'users.read',
            isStudioDelegable: true,
          },
        ],
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.permissions).toContain(
      'users.read',
    );
  });

  it('rejects permissions without delegation flag', async () => {
    assignments.find.mockResolvedValue([
      { roleId: 'staff-role' },
      { roleId: 'custom-role' },
    ]);

    roles.find.mockResolvedValue([
      staff,
      {
        ...customRole,
        permissions: [
          { name: 'users.read' },
        ],
      },
    ]);

    const result = await resolver.resolve(
      tenantId,
      userId,
    );

    expect(result.permissions).not.toContain(
      'users.read',
    );
  });

});
