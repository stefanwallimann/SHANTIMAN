import { describe, expect, it, vi } from 'vitest';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { Tenant, } from './entities/tenant.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { User } from '../users/entities/user.entity.js';

function setup(options: { processing?: boolean; authorized?: boolean; status?: string; failOutbox?: boolean } = {}) {
  const tenant = { id: 'tenant-1', onboardingStatus: options.status ?? 'INVITED', isActive: false };
  const old = { id: 'old-1', tenantId: tenant.id, email: 'old@example.invalid', roleId: 'role-1', usedAt: null, revokedAt: null };
  const job = { id: 'job-1', invitationId: old.id, status: options.processing ? 'PROCESSING' : 'PENDING' };
  const saves: any[] = [];
  let invitationNumber = 0;
  const manager: any = {
    findOne: vi.fn(async (entity: any, arg: any) => {
      if (entity === User && arg?.relations) return options.authorized === false ? null : { roles: [{ name: 'SUPER_ADMIN', permissions: [{ name: 'settings.manage' }] }] };
      return null;
    }),
    createQueryBuilder: vi.fn((entity: any) => ({
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getMany: vi.fn(async () => entity === InvitationDeliveryOutbox ? [job] : []),
      getOne: vi.fn(async () => entity === Tenant ? tenant : old),
    })),
    find: vi.fn(async () => [job]),
    create: vi.fn((entity: any, value: any) => ({ ...value, __entity: entity })),
    save: vi.fn(async (value: any) => {
      if (options.failOutbox && value.__entity === InvitationDeliveryOutbox && value.status === 'PENDING') throw new Error('synthetic write failure');
      if (value.__entity === TenantInvitation) value.id = `new-${++invitationNumber}`;
      saves.push({ ...value });
      return value;
    }),
  };
  const dataSource: any = { transaction: vi.fn(async (callback: any) => callback(manager)) };
  const crypto: any = { seal: vi.fn(() => ({ ciphertext: 'sealed', iv: 'iv', authTag: 'tag', keyVersion: 'test' })) };
  const service = new TenantInvitationService(dataSource, crypto);
  return { service, tenant, old, job, saves, manager, dataSource, crypto };
}

describe('B.1 invitation rotation focused security', () => {
  it('revokes previous invitation, cancels pending job, creates new hashed invitation and encrypted outbox', async () => {
    const x = setup();
    const result = await x.service.renew('tenant-1', 'admin-1');
    expect(result.tenantId).toBe('tenant-1');
    expect(result.invitationId).toBe('new-1');
    expect(x.old.revokedAt).toBeInstanceOf(Date);
    expect(x.job.status).toBe('CANCELLED');
    const next = x.saves.find(v => v.__entity === TenantInvitation);
    expect(next.email).toBe('old@example.invalid');
    expect(next.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(next.usedAt).toBeNull();
    expect(next.revokedAt).toBeNull();
    expect(x.saves.find(v => v.__entity === InvitationDeliveryOutbox)).toMatchObject({ status: 'PENDING', ciphertext: 'sealed', recipientEmail: 'old@example.invalid' });
    expect(JSON.stringify(result)).not.toContain('tokenHash');
    expect(x.tenant).toMatchObject({ onboardingStatus: 'INVITED', isActive: false });
  });
  it('normalizes a corrected owner email without altering tenant contact email', async () => {
    const x = setup();
    await x.service.renew('tenant-1', 'admin-1', ' NEW@EXAMPLE.INVALID ');
    expect(x.saves.find(v => v.__entity === TenantInvitation).email).toBe('new@example.invalid');
    expect(x.saves.find(v => v.__entity === InvitationDeliveryOutbox).recipientEmail).toBe('new@example.invalid');
  });
  it('rejects invalid email before opening transaction', async () => {
    const x = setup();
    await expect(x.service.renew('tenant-1', 'admin-1', 'invalid')).rejects.toThrow();
    expect(x.dataSource.transaction).not.toHaveBeenCalled();
  });
  it('rejects unauthorized admin without writing', async () => {
    const x = setup({ authorized: false });
    await expect(x.service.renew('tenant-1', 'admin-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(x.manager.save).not.toHaveBeenCalled();
  });
  it('rejects non-INVITED tenant', async () => {
    const x = setup({ status: 'WAITING_FOR_APPROVAL' });
    await expect(x.service.renew('tenant-1', 'admin-1')).rejects.toBeInstanceOf(ConflictException);
    expect(x.manager.save).not.toHaveBeenCalled();
  });
  it('rejects PROCESSING job without revocation', async () => {
    const x = setup({ processing: true });
    await expect(x.service.renew('tenant-1', 'admin-1')).rejects.toBeInstanceOf(ConflictException);
    expect(x.old.revokedAt).toBeNull();
    expect(x.manager.save).not.toHaveBeenCalled();
  });
  it('propagates failed outbox write so real transaction can roll back', async () => {
    const x = setup({ failOutbox: true });
    await expect(x.service.renew('tenant-1', 'admin-1')).rejects.toThrow('synthetic write failure');
  });
  it('requests pessimistic locks for tenant and invitation', async () => {
    const x = setup();
    await x.service.renew('tenant-1', 'admin-1');
    expect(x.manager.createQueryBuilder).toHaveBeenCalledWith(Tenant, 't');
    expect(x.manager.createQueryBuilder).toHaveBeenCalledWith(TenantInvitation, 'i');
    expect(x.manager.createQueryBuilder).toHaveBeenCalledWith(InvitationDeliveryOutbox, 'o');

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
