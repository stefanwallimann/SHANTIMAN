import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.service.js';

const names: Record<string, string> = { a: 'Yoga Zug', b: 'Aare Pilates' };
const roles: Record<string, string[]> = { a: ['MEMBER'], b: ['BUSINESS_OWNER'] };

describe('Studio selection', () => {
  const jwt = { signAsync: vi.fn() };
  const memberships = { find: vi.fn() };
  let service: AuthService;

  const session = (changes = {}) => ({
    userId: 'u', email: 'u@example.invalid', roles: [],
    exp: Math.floor(Date.now() / 1000) + 600, ...changes,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    jwt.signAsync.mockResolvedValue('token');
    memberships.find.mockResolvedValue([{ tenantId: 'a' }, { tenantId: 'b' }]);
    service = new AuthService(
      {} as any, jwt as any, memberships as any,
      { resolve: async (id: string) => ({ roles: roles[id], permissions: [] }) } as any,
      { findOne: async ({ where }: any) => ({
        id: where.id, name: names[where.id], isActive: true,
      }) } as any,
      new LoginLimiter(),
    );
  });

  it('lists active memberships by name with the roles of each studio', async () => {
    const studios = await service.findStudios('u');
    expect(studios.map(({ name, roles }) => [name, roles])).toEqual([
      ['Aare Pilates', ['BUSINESS_OWNER']], ['Yoga Zug', ['MEMBER']],
    ]);
    expect(memberships.find).toHaveBeenCalledWith({
      where: { userId: 'u', status: 'ACTIVE' },
    });
  });

  it('enters a studio without extending the session', async () => {
    await service.selectStudio(session(), 'b');
    const [payload, options] = jwt.signAsync.mock.calls[0];
    expect(payload).toMatchObject({
      sub: 'u', tenantId: 'b', roles: ['BUSINESS_OWNER'],
    });
    expect(options.expiresIn).toBeGreaterThan(590);
    expect(options.expiresIn).toBeLessThanOrEqual(600);
  });

  it('returns to a session without a studio', async () => {
    await service.leaveStudio(session());
    const [payload, options] = jwt.signAsync.mock.calls[0];
    expect(payload).toMatchObject({ sub: 'u', tenantId: null, roles: [] });
    expect(options.expiresIn).toBeLessThanOrEqual(600);
  });

  it('rejects a foreign studio, a SUPER_ADMIN and an expired session', async () => {
    await expect(service.selectStudio(session(), 'c'))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.selectStudio(session({ roles: ['SUPER_ADMIN'] }), 'a'))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.selectStudio(session({ exp: 1 }), 'a'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });
});
