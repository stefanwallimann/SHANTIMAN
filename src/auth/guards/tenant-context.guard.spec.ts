import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

import {
  TenantContextGuard,
} from './tenant-context.guard.js';

function contextFor(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('TenantContextGuard', () => {
  const guard = new TenantContextGuard();

  it('allows a valid tenant context', () => {
    expect(
      guard.canActivate(
        contextFor({ tenantId: 'tenant-1' }),
      ),
    ).toBe(true);
  });

  it('rejects a platform context', () => {
    expect(() =>
      guard.canActivate(
        contextFor({ tenantId: null }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects missing tenant context', () => {
    expect(() =>
      guard.canActivate(
        contextFor({}),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects empty tenant context', () => {
    expect(() =>
      guard.canActivate(
        contextFor({ tenantId: '  ' }),
      ),
    ).toThrow(ForbiddenException);
  });
});
