import { LoginLimiter } from './login-limiter.service.js';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TenantRoleResolverService } from './tenant-role-resolver.service.js';
import { AuthService } from './auth.service.js';
import bcrypt from 'bcrypt';

vi.mock('bcrypt', () => {
  const compare = vi.fn();
  return { compare, default: { compare } };
});

describe('M2.1 Resolver Security', () => {
  let assignments: any;
  let roles: any;
  let resolver: TenantRoleResolverService;

  beforeEach(() => {
    assignments = { find: vi.fn() };
    roles = { find: vi.fn() };
    resolver = new TenantRoleResolverService(assignments, roles, {
      findOne: vi.fn().mockResolvedValue({ id: 'tenant-1', isActive: true }),
      query: vi.fn().mockResolvedValue([]),
    } as any);
  });

  it('excludes SUPER_ADMIN', async () => {
    assignments.find.mockResolvedValue([{ roleId: '1' }, { roleId: '2' }]);
    roles.find.mockResolvedValue([
      { id: '1', name: 'SUPER_ADMIN', isSystemRole: true, tenantId: null, permissions: [{ name: 'platform.manage' }] },
      { id: '2', name: 'STAFF_MEMBER', isSystemRole: true, tenantId: null, permissions: [{ name: 'courses.read' }] },
    ]);
    const result = await resolver.resolve('tenant-1', 'user-1');
    expect(result.roles).toEqual(['STAFF_MEMBER']);
    expect(result.permissions).toEqual(['courses.read']);
  });

  it('excludes unknown roles', async () => {
    assignments.find.mockResolvedValue([{ roleId: '1' }]);
    roles.find.mockResolvedValue([
      { id: '1', name: 'PLATFORM_OPERATOR', isSystemRole: true, tenantId: null, permissions: [{ name: 'platform.manage' }] },
    ]);
    const result = await resolver.resolve('tenant-1', 'user-1');
    expect(result.roles).toEqual([]);
    expect(result.permissions).toEqual([]);
  });

  it('uses tenant and user scope', async () => {
    assignments.find.mockResolvedValue([{ roleId: '1' }]);
    roles.find.mockResolvedValue([
      { id: '1', name: 'MEMBER', isSystemRole: true, tenantId: null, permissions: [{ name: 'courses.read' }] },
    ]);
    await resolver.resolve('tenant-1', 'user-1');
    expect(assignments.find).toHaveBeenCalledWith({
      where: { tenantId: 'tenant-1', userId: 'user-1' },
    });
  });

  it('removes duplicate permissions', async () => {
    assignments.find.mockResolvedValue([{ roleId: '2' }, { roleId: '3' }]);
    roles.find.mockResolvedValue([
      { id: '2', name: 'STAFF_MEMBER', isSystemRole: true, tenantId: null, permissions: [{ name: 'courses.read' }] },
      { id: '3', name: 'TRAINER', isSystemRole: true, tenantId: null, permissions: [
        { name: 'courses.read' }, { name: 'courses.write' },
      ] },
    ]);
    const result = await resolver.resolve('tenant-1', 'user-1');
    expect(result.permissions).toEqual(['courses.read', 'courses.write']);
  });

  it('returns empty permissions without assignments', async () => {
    assignments.find.mockResolvedValue([]);
    const result = await resolver.resolve('tenant-1', 'user-1');
    expect(result).toEqual({ roles: [], permissions: [] });
    expect(roles.find).not.toHaveBeenCalled();
  });
});

describe('M2.1 Invalid Login', () => {
  let users: any;
  let jwt: any;
  let memberships: any;
  let resolver: any;
  let service: AuthService;
  let tenants: any;

  beforeEach(() => {
    vi.mocked(bcrypt.compare).mockReset();
    users = { findByEmail: vi.fn() };
    jwt = { signAsync: vi.fn() };
    memberships = { find: vi.fn() };
    resolver = { resolve: vi.fn() };
    tenants = {
      findOne: vi.fn().mockResolvedValue({
        id: 'tenant-1',
        isActive: true,
      }),
    };
    service = new AuthService(
      users, jwt, memberships, resolver, tenants, new LoginLimiter(),
    );
  });

  it('rejects unknown users', async () => {
    users.findByEmail.mockResolvedValue(null);
    const result = await service.login('unknown@example.ch', 'secret');
    expect(result.success).toBe(false);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('rejects invalid passwords', async () => {
    users.findByEmail.mockResolvedValue({
      id: 'user-1', passwordHash: 'hash', roles: [],
    });
    vi.mocked(bcrypt.compare).mockResolvedValue(false as never);
    const result = await service.login('test@example.ch', 'wrong');
    expect(result.success).toBe(false);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
});
