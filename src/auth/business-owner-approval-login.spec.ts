import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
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
    memberships as never, resolver as never, tenants as never);
  return { service, jwtService, tenants, resolver, usersService, memberships };
};

describe('M2.1 BUSINESS_OWNER approval login block', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('rejects an active owner whose studio is WAITING_FOR_APPROVAL', async () => {
    const f = fixtures();
    // Use bcrypt actual hashing/compare, not the skipped legacy mock.
    const validHash = await bcrypt.hash('IsolatedTestPassword!123', 4);
    f.usersService.findByEmail.mockResolvedValue({
      id: 'isolated-user', email: 'approval@example.invalid',
      passwordHash: validHash, isActive: true, roles: [],
    });
    // findOne returns null because AuthService always queries isActive:true
    await expect(f.service.login('approval@example.invalid', 'IsolatedTestPassword!123'))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(f.tenants.findOne).toHaveBeenCalledWith({
      where: { id: 'isolated-tenant', isActive: true },
    });
    expect(f.jwtService.signAsync).not.toHaveBeenCalled();
    expect(f.resolver.resolve).not.toHaveBeenCalled();
  });

  it('does not issue a JWT when tenant membership is missing', async () => {
    const f = fixtures();
    const validHash = await bcrypt.hash('IsolatedTestPassword!123', 4);
    f.usersService.findByEmail.mockResolvedValue({
      id: 'isolated-user', email: 'approval@example.invalid',
      passwordHash: validHash, isActive: true, roles: [],
    });
    // No membership: the tenant lookup must never be reached.
    f.memberships.find.mockResolvedValue([]);
    await expect(f.service.login('approval@example.invalid', 'IsolatedTestPassword!123'))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(f.jwtService.signAsync).not.toHaveBeenCalled();
    expect(f.tenants.findOne).not.toHaveBeenCalled();
  });
});
