import { LoginLimiter } from './login-limiter.service.js';
import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

vi.mock('bcrypt', () => {
  const compare = vi.fn();

  return {
    compare,
    default: { compare },
  };
});

import bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';

describe('M2.1 JWT security', () => {
  let service: AuthService;
  let users: any;
  let jwt: any;
  let memberships: any;
  let resolver: any;
  let tenants: any;

  beforeEach(() => {
    users = { findByEmail: vi.fn() };
    jwt = { signAsync: vi.fn().mockResolvedValue('token') };
    memberships = { find: vi.fn() };
    resolver = { resolve: vi.fn() };
    tenants = {
      findOne: vi.fn().mockResolvedValue({
        id: 'tenant-1',
        isActive: true,
      }),
    };

    vi.mocked(bcrypt.compare).mockReset();
    vi.mocked(bcrypt.compare)
      .mockResolvedValue(true as never);

    service = new AuthService(
      users, jwt, memberships, resolver, tenants, new LoginLimiter(),
    );
  });

  function loginUser(roles: any[] = []) {
    users.findByEmail.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.ch',
      passwordHash: 'hash',
      isActive: true,
      roles,
    });
  }

  it('SUPER_ADMIN receives platform JWT', async () => {
    loginUser([{
      name: 'SUPER_ADMIN',
      permissions: [{ name: 'settings.manage' }],
    }]);

    await service.login('test@example.ch', 'secret');

    const payload = jwt.signAsync.mock.calls[0][0];

    expect(payload.tenantId).toBeNull();
    expect(payload.roles).toEqual(['SUPER_ADMIN']);
    expect(payload.permissions)
      .toContain('settings.manage');

    expect(memberships.find).not.toHaveBeenCalled();
  });

  it('BUSINESS_OWNER receives tenant permissions', async () => {
    loginUser();

    memberships.find.mockResolvedValue([
      { tenantId: 'tenant-1' },
    ]);

    resolver.resolve.mockResolvedValue({
      roles: ['BUSINESS_OWNER'],
      permissions: ['courses.manage'],
    });

    await service.login('test@example.ch', 'secret');

    const payload = jwt.signAsync.mock.calls[0][0];

    expect(payload.tenantId).toBe('tenant-1');
    expect(payload.roles).toEqual(['BUSINESS_OWNER']);
    expect(payload.permissions)
      .toEqual(['courses.manage']);

    expect(resolver.resolve)
      .toHaveBeenCalledWith('tenant-1', 'user-1');
  });

  it('signs in without a studio when there is no membership', async () => {
    loginUser();
    memberships.find.mockResolvedValue([]);

    await service.login('test@example.ch', 'secret');

    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
  });

  it('signs in without a studio when there are several', async () => {
    loginUser();

    memberships.find.mockResolvedValue([
      { tenantId: 'tenant-1' },
      { tenantId: 'tenant-2' },
    ]);
    tenants.findOne.mockImplementation(async ({ where }: any) =>
      ({ id: where.id, name: where.id, isActive: true }));
    resolver.resolve.mockResolvedValue({ roles: ['MEMBER'], permissions: [] });

    await service.login('test@example.ch', 'secret');

    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
  });

  it('signs in without a studio when the role is missing', async () => {
    loginUser();

    memberships.find.mockResolvedValue([
      { tenantId: 'tenant-1' },
    ]);

    resolver.resolve.mockResolvedValue({
      roles: [],
      permissions: [],
    });

    await service.login('test@example.ch', 'secret');

    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
  });
});
