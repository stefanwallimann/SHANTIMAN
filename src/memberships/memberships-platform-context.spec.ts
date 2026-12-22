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
} from '../auth/guards/tenant-context.guard.js';

function contextFor(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('Memberships platform context security', () => {
  it('rejects SUPER_ADMIN platform context', () => {
    const guard = new TenantContextGuard();

    const user = {
      userId: 'platform-admin',
      tenantId: null,
      roles: ['SUPER_ADMIN'],
      permissions: ['settings.manage'],
    };

    expect(() =>
      guard.canActivate(
        contextFor(user),
      ),
    ).toThrow(ForbiddenException);
  });
});
