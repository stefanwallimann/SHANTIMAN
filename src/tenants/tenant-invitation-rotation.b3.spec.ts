import { describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { User } from '../users/entities/user.entity.js';

function setup(status: string, authorized = false) {
  const tenant = {
    id: 'tenant-b3',
    onboardingStatus: 'INVITED',
    isActive: false,
  };

  const invitation = {
    id: 'inv-b3',
    tenantId: tenant.id,
    email: 'owner@example.invalid',
    roleId: 'role-b3',
    usedAt: null,
    revokedAt: null as Date | null,
  };

  const job = {
    id: 'job-b3',
    invitationId: invitation.id,
    status,
    authorizedAt: authorized ? new Date() : null,
    authorizationAttempt: authorized ? 1 : null,
  };

  const manager: any = {
    findOne: vi.fn(async (entity: any, options: any) => {
      if (entity === User && options?.relations) {
        return {
          roles: [{
            name: 'SUPER_ADMIN',
            permissions: [{ name: 'settings.manage' }],
          }],
        };
      }
      return null;
    }),

    createQueryBuilder: vi.fn((entity: any) => ({
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getMany: vi.fn(async () => entity === InvitationDeliveryOutbox ? [job] : []),
      getOne: vi.fn(async () =>
        entity === Tenant ? tenant : invitation
      ),
    })),

    find: vi.fn(async () => [job]),

    create: vi.fn((entity: any, value: any) => ({
      ...value,
      __entity: entity,
    })),

    save: vi.fn(async (value: any) => {
      if (value.__entity === TenantInvitation) {
        value.id = 'new-b3';
      }
      return value;
    }),
  };

  const ds: any = {
    transaction: vi.fn(async (callback: any) =>
      callback(manager)
    ),
  };

  const crypto: any = {
    seal: vi.fn(() => ({
      ciphertext: 'synthetic',
      iv: 'iv',
      authTag: 'tag',
      keyVersion: 'test',
    })),
  };

  return {
    service: new TenantInvitationService(ds, crypto),
    tenant,
    invitation,
    job,
    manager,
  };
}

describe('B.2.2-B3 Rotation Authorization Guards', () => {

  it('B3-01 blocks DELIVERY_AUTHORIZED', async () => {
    const x = setup('DELIVERY_AUTHORIZED', true);

    await expect(
      x.service.renew('tenant-b3', 'admin-b3')
    ).rejects.toBeInstanceOf(ConflictException);

    expect(x.invitation.revokedAt).toBeNull();
    expect(x.manager.save).not.toHaveBeenCalled();
  });

  it('B3-02 blocks authorized FAILED', async () => {
    const x = setup('FAILED', true);

    await expect(
      x.service.renew('tenant-b3', 'admin-b3')
    ).rejects.toBeInstanceOf(ConflictException);

    expect(x.invitation.revokedAt).toBeNull();
    expect(x.manager.save).not.toHaveBeenCalled();
  });

  it('B3-03 preserves SENT history', async () => {
    const x = setup('SENT', true);

    await expect(
      x.service.renew('tenant-b3', 'admin-b3')
    ).rejects.toBeInstanceOf(ConflictException);

    expect(x.job.status).toBe('SENT');
    expect(x.invitation.revokedAt).toBeNull();
    expect(x.manager.save).not.toHaveBeenCalled();
  });

  it('B3-04 still rotates PENDING', async () => {
    const x = setup('PENDING');

    await expect(
      x.service.renew('tenant-b3', 'admin-b3')
    ).resolves.toBeDefined();

    expect(x.job.status).toBe('CANCELLED');
    expect(x.invitation.revokedAt).toBeInstanceOf(Date);

    expect(x.manager.createQueryBuilder).toHaveBeenCalledWith(
      InvitationDeliveryOutbox, 'o'
    );

    const builders = x.manager.createQueryBuilder.mock.results.map(
      (result: any) => result.value
    );

    expect(builders).toHaveLength(3);

    for (const builder of builders) {
      expect(builder.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(builder.setLock).toHaveBeenCalledTimes(1);
    }

    const calls = x.manager.createQueryBuilder.mock.calls.map((call: any[]) => call[0]);
    expect(calls.indexOf(Tenant)).toBeLessThan(calls.indexOf(TenantInvitation));
    expect(calls.indexOf(TenantInvitation)).toBeLessThan(calls.indexOf(InvitationDeliveryOutbox));
  });

});
