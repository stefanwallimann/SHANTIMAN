import { describe, expect, it, vi } from 'vitest';
import { ConflictException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { InvitationCryptoService } from './invitation-crypto.service.js';
import { beforeEach, afterEach } from 'vitest';
import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { createHash } from 'node:crypto';

const dto = { studioName: '  Test Studio  ', ownerEmail: ' Owner@Example.CH ' };
const admin = {
  roles: [{ name: 'SUPER_ADMIN', permissions: [{ name: 'settings.manage' }] }],
};
function setup(options: { user?: unknown; owner?: unknown; invitation?: unknown; role?: unknown; failSettings?: boolean } = {}) {
  const records: Array<{ entity: unknown; data: any }> = [];
  const manager = {
    findOne: vi.fn(async (entity: unknown, query: any) => {
      if (entity === User && query.where.id) return options.user === undefined ? admin : options.user;
      if (entity === User && query.where.email) return options.owner ?? null;
      if (entity === TenantInvitation) return options.invitation ?? null;
      if (entity === Role) return options.role === undefined ? { id: 'role-1' } : options.role;
      throw Error('Unexpected dependency');
    }),
    create: vi.fn((entity: unknown, data: any) => { records.push({ entity, data }); return { ...data }; }),
    save: vi.fn(async (record: any) => {
      if (options.failSettings && record.tenantId && !record.tokenHash) {
        throw Error('Simulated settings write failure');
      }
      return { ...record, id: record.id ?? `id-${manager.save.mock.calls.length}` };
    }),
  };
  const dataSource = { transaction: vi.fn(async (callback: (em: any) => Promise<any>) => callback(manager)) };
  return {service: new TenantInvitationService(dataSource as any, new InvitationCryptoService()), manager, dataSource, records};
}

const oldKey = process.env.INVITATION_OUTBOX_KEY_HEX;
const oldVersion = process.env.INVITATION_OUTBOX_KEY_VERSION;
describe('M2.1-B.5.2 internal invitation service', () => {
  beforeEach(() => {
    process.env.INVITATION_OUTBOX_KEY_HEX = 'b'.repeat(64);
    process.env.INVITATION_OUTBOX_KEY_VERSION = 'v1';
  });
  afterEach(() => {
    if (oldKey === undefined) delete process.env.INVITATION_OUTBOX_KEY_HEX;
    else process.env.INVITATION_OUTBOX_KEY_HEX = oldKey;
    if (oldVersion === undefined) delete process.env.INVITATION_OUTBOX_KEY_VERSION;
    else process.env.INVITATION_OUTBOX_KEY_VERSION = oldVersion;
  });

  it('creates tenant, settings, hash-only invitation within one transaction', async () => {
    const {service, manager, dataSource, records} = setup();
    const result = await service.create(dto, 'admin-1');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.save).toHaveBeenCalledTimes(4);
    expect(records.map(r => r.entity)).toEqual([Tenant, TenantSettings, TenantInvitation, InvitationDeliveryOutbox]);
    expect(records[0].data).toMatchObject({ name: 'Test Studio', isActive: false, onboardingStatus: 'INVITED' });
    expect(records[0].data.slug).toMatch(/^studio-[a-f0-9]{32}$/);
    expect(records[2].data).toMatchObject({email: 'owner@example.ch', roleId: 'role-1', createdBy: 'admin-1', usedAt: null, revokedAt: null});
    const outbox = records[3].data;
    expect(outbox).toMatchObject({deliveryType: 'TENANT_INVITATION', recipientEmail: 'owner@example.ch', status: 'PENDING'});
    expect(outbox.ciphertext).toBeTruthy();
    expect(JSON.stringify(result)).not.toContain('deliveryToken');
    const plaintext = new InvitationCryptoService().unseal(outbox);
    expect(records[2].data.tokenHash).toBe(createHash('sha256').update(plaintext).digest('hex'));
    expect(records[2].data.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(records[2].data.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 48 * 60 * 60 * 1000);
  });
  it('refuses unauthorized caller before any write', async () => {
    const {service, manager} = setup({user: { roles: [{name: 'BUSINESS_OWNER', permissions: []}] }});
    await expect(service.create(dto, 'owner-1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('rejects owner email already registered', async () => {
    const {service, manager} = setup({owner: {id:'existing'}});
    await expect(service.create(dto, 'admin-1')).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('rejects a second open invitation for the owner email', async () => {
    const {service, manager} = setup({invitation: {id:'open-1'}});
    await expect(service.create(dto, 'admin-1')).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('rejects BUSINESS_OWNER role not found', async () => {
    const {service, manager} = setup({role: null});
    await expect(service.create(dto, 'admin-1')).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('does not swallow transaction write failures', async () => {
    const {service, manager} = setup({failSettings:true});
    await expect(service.create(dto, 'admin-1')).rejects.toThrow('Simulated settings write failure');
    expect(manager.save).toHaveBeenCalledTimes(2);
  });
  it('fails before writing if encryption is not configured', async () => {
    const {service, dataSource} = setup();
    delete process.env.INVITATION_OUTBOX_KEY_HEX;
    await expect(service.create(dto, 'admin-1')).rejects.toThrow('Missing invitation encryption key');
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
  it('propagates failed outbox writes', async () => {
    const {service, manager} = setup();
    const original = manager.save.getMockImplementation()!;
    manager.save.mockImplementation(async (record:any) => {
      if (record.ciphertext) throw Error('Outbox insertion failed');
      return original(record);
    });
    await expect(service.create(dto,'admin-1')).rejects.toThrow('Outbox insertion failed');
    expect(manager.save).toHaveBeenCalledTimes(4);
  });
  it('rejects blank studio names before opening a transaction', async () => {
    const {service, dataSource} = setup();
    await expect(service.create({studioName:'   ', ownerEmail:'a@example.ch'}, 'admin-1')).rejects.toBeInstanceOf(ConflictException);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
});
