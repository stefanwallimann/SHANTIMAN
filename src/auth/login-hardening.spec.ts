import { LoginLimiter } from './login-limiter.service.js';
import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

vi.mock('bcrypt', () => ({
  compare: vi.fn().mockResolvedValue(true),
}));

import { AuthService } from './auth.service.js';

describe('Login Hardening Security', () => {
  let service: AuthService;
  let users: any;
  let jwt: any;
  let memberships: any;
  let resolver: any;
  let tenants: any;

  beforeEach(() => {
    users = {
      findByEmail: vi.fn().mockResolvedValue({
        id: 'user-1',
        email: 'test@example.ch',
        passwordHash: 'hash',
        isActive: true,
        roles: [],
      }),
    };

    jwt = {
      signAsync: vi.fn().mockResolvedValue('token'),
    };

    memberships = {
      find: vi.fn().mockResolvedValue([
        { tenantId: 'tenant-1' },
      ]),
    };

    resolver = {
      resolve: vi.fn().mockResolvedValue({
        roles: ['BUSINESS_OWNER'],
        permissions: ['courses.manage'],
      }),
    };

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

  it('rejects inactive user', async () => {
    users.findByEmail.mockResolvedValue({
      id: 'user-1',
      isActive: false,
      passwordHash: 'hash',
      roles: [],
    });

    await expect(
      service.login('test@example.ch', 'secret'),
    ).rejects.toThrow();

    expect(jwt.signAsync).not.toHaveBeenCalled();
    expect(tenants.findOne).not.toHaveBeenCalled();
  });

  it('signs in without a studio when the tenant is missing', async () => {
    tenants.findOne.mockResolvedValue(null);

    await service.login('test@example.ch', 'secret');

    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('allows active BUSINESS_OWNER', async () => {
    const result = await service.login(
      'test@example.ch',
      'secret',
    );

    expect(result.accessToken).toBe('token');

    expect(tenants.findOne).toHaveBeenCalledWith({
      where: {
        id: 'tenant-1',
      },
    });

    expect(jwt.signAsync).toHaveBeenCalled();
  });

  it('allows active SUPER_ADMIN', async () => {
    users.findByEmail.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@example.ch',
      passwordHash: 'hash',
      isActive: true,
      roles: [{
        name: 'SUPER_ADMIN',
        permissions: [],
      }],
    });

    await service.login(
      'admin@example.ch',
      'secret',
    );

    const payload = jwt.signAsync.mock.calls[0][0];

    expect(payload.tenantId).toBeNull();
    expect(payload.roles).toEqual(['SUPER_ADMIN']);

    expect(tenants.findOne).not.toHaveBeenCalled();
  });
});
