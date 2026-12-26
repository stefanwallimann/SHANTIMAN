import { ConflictException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { endStudioMembership } from '../courses/studio-membership.js';
import { notifyMembershipEnded } from '../notifications/course-notifications.js';
import { AccountController } from './account.controller.js';
import { StudioMembersController } from './studio-members.controller.js';
import { StudioMembersService } from './studio-members.service.js';

vi.mock('../notifications/course-notifications.js');

describe('endStudioMembership', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  function setup(members: unknown[], roles: unknown[]) {
    const query = vi.fn(async (sql: string) =>
      sql.includes('FROM tenant_users') ? members
        : sql.includes('BUSINESS_OWNER') ? roles : []);
    const writes = () => query.mock.calls
      .map(([sql]) => sql).filter(sql => /^(UPDATE|DELETE)/.test(sql));
    return { manager: { query } as any, writes };
  }

  it('ends enrollments, roles and membership and reports it', async () => {
    const { manager, writes } = setup([{}], []);
    await endStudioMembership(manager, 't', 'u', 'owner');
    expect(writes()).toEqual([
      expect.stringContaining("SET status = 'ENDED'"),
      expect.stringContaining("SET status = 'WITHDRAWN'"),
      expect.stringContaining('DELETE FROM tenant_user_roles'),
      expect.stringContaining('UPDATE tenant_users'),
    ]);
    expect(notifyMembershipEnded)
      .toHaveBeenCalledWith(manager, 't', 'u', 'owner');
  });

  it.each([
    ['owners and staff', [{}], [{}], ConflictException],
    ['users outside the studio', [], [], NotFoundException],
  ])('rejects %s without a change', async (_name, members, roles, error) => {
    const { manager, writes } = setup(members, roles);
    await expect(endStudioMembership(manager, 't', 'u', 'u'))
      .rejects.toBeInstanceOf(error);
    expect(writes()).toEqual([]);
  });
});

describe('membership endpoints', () => {
  it('limits the member administration to owners', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, StudioMembersController))
      .toEqual([JwtAuthGuard, TenantContextGuard, RolesGuard]);
    expect(Reflect.getMetadata(ROLES_KEY, StudioMembersController))
      .toEqual(['BUSINESS_OWNER']);
  });

  it.each([['s', 'new'], ['other', null], [null, null]])(
    'leaving from a session in %s returns token %s', async (tenantId, token) => {
      const service = { endMembership: vi.fn() };
      const controller = new AccountController(
        service as any,
        { leaveStudio: async () => ({ accessToken: 'new' }) } as any,
      );
      await expect(controller.leave('s', { user: { userId: 'u', tenantId } } as any))
        .resolves.toEqual({ accessToken: token });
      expect(service.endMembership).toHaveBeenCalledWith('s', 'u', 'u');
    },
  );

  it('reports a missing membership', async () => {
    const service = new StudioMembersService({ query: async () => [] } as any);
    await expect(service.findAffected('s', 'u'))
      .rejects.toBeInstanceOf(NotFoundException);
  });
});
