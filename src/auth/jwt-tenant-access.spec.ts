import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './strategies/jwt.strategy.js';

describe('JWT Tenant Access Security', () => {
  let strategy: JwtStrategy;
  let users: any;
  let tenants: any;
  let memberships: any;
  let resolver: any;

  const token = {
    sub: 'user-1',
    tenantId: 'tenant-1',
  };

  beforeEach(() => {
    const config = {
      get: vi.fn().mockReturnValue('x'.repeat(32)),
    };

    users = {
      findOne: vi.fn().mockResolvedValue({
        id: 'user-1',
        email: 'test@example.ch',
        isActive: true,
        roles: [],
      }),
    };

    tenants = {
      findOne: vi.fn().mockResolvedValue({
        id: 'tenant-1',
        isActive: true,
      }),
      query: vi.fn().mockResolvedValue([]),
    };

    memberships = {
      findOne: vi.fn().mockResolvedValue({
        tenantId: 'tenant-1',
        userId: 'user-1',
      }),
    };

    resolver = {
      resolve: vi.fn().mockResolvedValue({
        roles: ['BUSINESS_OWNER'],
        permissions: ['courses.manage'],
      }),
    };

    strategy = new JwtStrategy(
      config as unknown as ConfigService,
      users,
      tenants,
      memberships,
      resolver,
    );
  });

  it('allows active tenant user', async () => {
    const result = await strategy.validate(token);

    expect(result.roles).toEqual(['BUSINESS_OWNER']);
    expect(result.tenantId).toBe('tenant-1');

    expect(tenants.findOne).toHaveBeenCalledWith({
      where: {
        id: 'tenant-1',
      },
    });
    expect(result.tenantActive).toBe(true);
    expect(result.selfService).toBe(true);
  });

  it('reports a studio without self-service', async () => {
    tenants.query.mockResolvedValue([{}]);

    expect((await strategy.validate(token)).selfService).toBe(false);
  });

  it('rejects inactive user', async () => {
    users.findOne.mockResolvedValue(null);

    await expect(
      strategy.validate(token),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(tenants.findOne).not.toHaveBeenCalled();
  });

  it('allows downgraded owner of an inactive studio', async () => {
    tenants.findOne.mockResolvedValue({ id: 'tenant-1', isActive: false });
    resolver.resolve.mockResolvedValue({ roles: ['MEMBER'], permissions: [] });

    const result = await strategy.validate(token);

    expect(result.roles).toEqual(['MEMBER']);
    expect(result.tenantActive).toBe(false);
  });

  it('rejects other users of an inactive studio', async () => {
    tenants.findOne.mockResolvedValue({ id: 'tenant-1', isActive: false });
    resolver.resolve.mockResolvedValue({ roles: [], permissions: [] });

    await expect(
      strategy.validate(token),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects missing tenant', async () => {
    tenants.findOne.mockResolvedValue(null);

    await expect(
      strategy.validate(token),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('rejects removed membership', async () => {
    memberships.findOne.mockResolvedValue(null);

    await expect(
      strategy.validate(token),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('rejects removed tenant role', async () => {
    resolver.resolve.mockResolvedValue({
      roles: [],
      permissions: [],
    });

    await expect(
      strategy.validate(token),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('allows active SUPER_ADMIN', async () => {
    users.findOne.mockResolvedValue({
      id: 'user-1',
      email: 'admin@example.ch',
      roles: [{
        name: 'SUPER_ADMIN',
        permissions: [{ name: 'settings.manage' }],
      }],
    });

    const result = await strategy.validate({
      sub: 'user-1',
      tenantId: null,
    });

    expect(result.roles).toEqual(['SUPER_ADMIN']);
    expect(result.permissions).toContain('settings.manage');
    expect(tenants.findOne).not.toHaveBeenCalled();
  });

  it('leaves a session without a studio no rights', async () => {
    const result = await strategy.validate({
      sub: 'user-1',
      tenantId: null,
    });

    expect(result.tenantId).toBeNull();
    expect(result.roles).toEqual([]);
    expect(result.permissions).toEqual([]);
  });

  it('rejects invalid token context', async () => {
    await expect(
      strategy.validate({
        sub: '',
        tenantId: 'tenant-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(users.findOne).not.toHaveBeenCalled();
  });
});
