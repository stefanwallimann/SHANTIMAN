import { LoginLimiter } from './login-limiter.service.js';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';

// Uses the actual login implementation. No live database or JWTs.
const fixtures = () => {
  const usersService = { findByEmail: vi.fn().mockResolvedValue({
    id: 'isolated-user', email: 'approval@example.invalid', passwordHash: 'unused-initial',
    isActive: true, roles: [],
  }) };
  const jwtService = { signAsync: vi.fn().mockResolvedValue('must-not-be-issued') };
  const memberships = { find: vi.fn().mockResolvedValue([{
    userId: 'isolated-user', tenantId: 'isolated-tenant',
  }]) };
  const resolver = { resolve: vi.fn().mockResolvedValue({
    roles: ['BUSINESS_OWNER'], permissions: [],
  }) };
  const tenants = { findOne: vi.fn().mockResolvedValue(null) };
  const service = new AuthService(usersService as never, jwtService as never,
    memberships as never, resolver as never, tenants as never,
    new LoginLimiter());
  return { service, jwtService, tenants, resolver, usersService, memberships };
};

describe('BUSINESS_OWNER login without active studio', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('logs in the owner of an inactive studio as MEMBER', async () => {
    const f = fixtures();
    // Use bcrypt actual hashing/compare, not the skipped legacy mock.
    const validHash = await bcrypt.hash('IsolatedTestPassword!123', 4);
    f.usersService.findByEmail.mockResolvedValue({
      id: 'isolated-user', email: 'approval@example.invalid',
      passwordHash: validHash, isActive: true, roles: [],
    });
    f.tenants.findOne.mockResolvedValue({ id: 'isolated-tenant', isActive: false });
    f.resolver.resolve.mockResolvedValue({ roles: ['MEMBER'], permissions: [] });
    await f.service.login('approval@example.invalid', 'IsolatedTestPassword!123');
    expect(f.jwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'isolated-tenant', roles: ['MEMBER'] }),
    );
  });

  it('signs in other users of an inactive studio without a studio', async () => {
    const f = fixtures();
    const validHash = await bcrypt.hash('IsolatedTestPassword!123', 4);
    f.usersService.findByEmail.mockResolvedValue({
      id: 'isolated-user', email: 'approval@example.invalid',
      passwordHash: validHash, isActive: true, roles: [],
    });
    f.tenants.findOne.mockResolvedValue({ id: 'isolated-tenant', isActive: false });
    f.resolver.resolve.mockResolvedValue({ roles: [], permissions: [] });
    await f.service.login('approval@example.invalid', 'IsolatedTestPassword!123');
    expect(f.jwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
  });

  it('signs in without a studio when the membership is missing', async () => {
    const f = fixtures();
    const validHash = await bcrypt.hash('IsolatedTestPassword!123', 4);
    f.usersService.findByEmail.mockResolvedValue({
      id: 'isolated-user', email: 'approval@example.invalid',
      passwordHash: validHash, isActive: true, roles: [],
    });
    // No membership: the tenant lookup must never be reached.
    f.memberships.find.mockResolvedValue([]);
    await f.service.login('approval@example.invalid', 'IsolatedTestPassword!123');
    expect(f.jwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: null, roles: [], permissions: [] }),
    );
    expect(f.tenants.findOne).not.toHaveBeenCalled();
  });
});
