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

function contextFor(user: unknown, method = 'GET'): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, method }),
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

  it('allows reading but not writing in an inactive studio', () => {
    const user = { tenantId: 'tenant-1', tenantActive: false };

    expect(guard.canActivate(contextFor(user))).toBe(true);
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() =>
        guard.canActivate(contextFor(user, method)),
      ).toThrow(ForbiddenException);
    }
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
