import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { InvitationCryptoService } from './invitation-crypto.service.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const DB = process.env.SHANTIMAN_IT_DB;
const expected = 'shantiman_onboarding_it_20261218_185918';
const marker = `b1c22v2-${randomUUID()}`;

describe.skipIf(!DB)('B.1 C2.2 real PostgreSQL token rotation, isolated', () => {
  let ds: DataSource;
  let service: TenantInvitationService;
  let adminId: string;
  let roleId: string;
  const tenantIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(async () => {
    if (DB !== expected || !/^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/.test(DB ?? '')) {
      throw new Error('FATAL: isolated database not explicitly selected');
    }
    dotenv.config({ path: '/app/.env', quiet: true });
    if (!process.env.INVITATION_OUTBOX_KEY_HEX || !process.env.INVITATION_OUTBOX_KEY_VERSION) {
      throw new Error('FATAL: isolated encryption configuration missing');
    }
    ds = new DataSource({
      type: 'postgres', host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
      username: process.env.DB_USER, password: process.env.DB_PASSWORD, database: DB,
      entities: [Tenant, TenantInvitation, InvitationDeliveryOutbox, TenantSettings, User, Role, Permission],
      synchronize: false,
    });
    await ds.initialize();
    const [identity] = await ds.query('SELECT current_database() AS db');
    if (identity.db !== expected) throw new Error('FATAL: database identity mismatch');
    const roles = await ds.getRepository(Role).find({ relations: { permissions: true } });
    const superRole = roles.find(r => r.name === 'SUPER_ADMIN' && r.permissions?.some(p => p.name === 'settings.manage'));
    const business = roles.find(r => r.name === 'BUSINESS_OWNER');
    if (!superRole || !business) throw new Error('FATAL: required roles or permissions absent');
    roleId = business.id;
    const admin = await ds.transaction(async (manager) => manager.getRepository(User).save({
      email: `${marker}-admin@example.invalid`, firstName: 'Synthetic', lastName: 'Admin',
      passwordHash: 'not-a-login-hash', isActive: true, emailVerified: false,
      roles: [superRole],
    }));
    adminId = admin.id;
    userIds.push(adminId);
    service = new TenantInvitationService(ds, new InvitationCryptoService());
  });

  async function fixture() {
    return ds.transaction(async (manager) => {
    const tenant = await manager.getRepository(Tenant).save({
      slug: `${marker}-${tenantIds.length}`, name: 'B1 C2.2 synthetic',
      onboardingStatus: 'INVITED', isActive: false,
    });

    const oldToken = randomBytes(32).toString('hex');
    const invitation = await manager.getRepository(TenantInvitation).save({
      tenantId: tenant.id, email: `${marker}-${tenantIds.length}@example.invalid`, roleId,
      tokenHash: createHash('sha256').update(oldToken).digest('hex'),
      expiresAt: new Date(Date.now() + 3_600_000), usedAt: null, revokedAt: null, createdBy: adminId,
    });
    const sealed = new InvitationCryptoService().seal(oldToken);
    const job = await manager.getRepository(InvitationDeliveryOutbox).save({
      tenantId: tenant.id, invitationId: invitation.id, deliveryType: 'TENANT_INVITATION',
      recipientEmail: invitation.email, ...sealed, status: 'PENDING',
    });
    return { tenant, invitation, job };
    }).then((created) => { tenantIds.push(created.tenant.id); return created; });
  }

  afterAll(async () => {
    if (!ds?.isInitialized) return;
    try {
      await ds.transaction(async (manager) => {
        for (const id of tenantIds) {
          const [tenant] = await manager.query(
            'SELECT id FROM tenants WHERE id=$1 AND name=$2 AND slug LIKE $3 FOR UPDATE',
            [id, 'B1 C2.2 synthetic', `${marker}%`],
          );
          if (!tenant) throw new Error('Unexpected synthetic tenant');

          await manager.query(
            'DELETE FROM invitation_delivery_outbox WHERE tenant_id=$1',
            [id],
          );
          await manager.query(
            'DELETE FROM tenant_invitations WHERE tenant_id=$1',
            [id],
          );
          await manager.query(
            'DELETE FROM tenant_settings WHERE tenant_id=$1',
            [id],
          );
          await manager.query(
            'DELETE FROM tenants WHERE id=$1 AND name=$2',
            [id, 'B1 C2.2 synthetic'],
          );
        }

        for (const id of userIds) {
          const [user] = await manager.query(
            'SELECT id FROM users WHERE id=$1 AND email LIKE $2 FOR UPDATE',
            [id, `${marker}%`],
          );
          if (!user) throw new Error('Unexpected synthetic user');

          await manager.query(
            'DELETE FROM user_roles WHERE "usersId"=$1',
            [id],
          );
          await manager.query(
            'DELETE FROM users WHERE id=$1 AND email LIKE $2',
            [id, `${marker}%`],
          );
        }
      });
      const [residual] = await ds.query(`
        SELECT
          (SELECT count(*)::int FROM tenants WHERE slug LIKE $1) AS tenants,
          (SELECT count(*)::int FROM tenant_invitations WHERE email LIKE $1) AS invitations,
          (SELECT count(*)::int FROM invitation_delivery_outbox WHERE recipient_email LIKE $1) AS outbox,
          (SELECT count(*)::int FROM users WHERE email LIKE $1) AS users,
          (SELECT count(*)::int FROM user_roles ur JOIN users u ON u.id=ur."usersId" WHERE u.email LIKE $1) AS roles,
          (SELECT count(*)::int FROM tenant_settings ts JOIN tenants t ON t.id=ts.tenant_id WHERE t.slug LIKE $1) AS settings
      `, [`${marker}%`]);
      if (Object.values(residual).some((n) => n !== 0)) throw new Error('Residual synthetic records');
    } finally { await ds.destroy(); }
  });

  it('rotates persisted invitation, updates recipient, and preserves inactive tenant', async () => {
    const { tenant, invitation, job } = await fixture();
    const newEmail = `${marker}-corrected@example.invalid`;
    const result = await service.renew(tenant.id, adminId, newEmail);
    expect(result.invitationId).not.toBe(invitation.id);
    const old = await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitation.id });
    expect(old.revokedAt).not.toBeNull();
    const next = await ds.getRepository(TenantInvitation).findOneByOrFail({ id: result.invitationId });
    expect(next.email).toBe(newEmail);
    expect(next.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(next.tokenHash).not.toBe(invitation.tokenHash);
    expect((await ds.getRepository(InvitationDeliveryOutbox).findOneByOrFail({ id: job.id })).status).toBe('CANCELLED');
    const nextJobs = await ds.getRepository(InvitationDeliveryOutbox).findBy({ invitationId: next.id });
    expect(nextJobs).toHaveLength(1);
    expect(nextJobs[0]).toMatchObject({ status: 'PENDING', recipientEmail: newEmail });
    expect((await ds.getRepository(Tenant).findOneByOrFail({ id: tenant.id }))).toMatchObject({ onboardingStatus: 'INVITED', isActive: false });
  });

  it('rejects PROCESSING job without persisting a rotation', async () => {
    const { tenant, invitation, job } = await fixture();
    await ds.getRepository(InvitationDeliveryOutbox).update(job.id, { status: 'PROCESSING' });
    await expect(service.renew(tenant.id, adminId)).rejects.toThrow();
    expect((await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitation.id })).revokedAt).toBeNull();
    expect(await ds.getRepository(TenantInvitation).countBy({ tenantId: tenant.id })).toBe(1);
  });


  it('rolls back all rotation writes after a late PostgreSQL constraint failure', async () => {
    const { tenant, invitation, job } = await fixture();
    // A transaction-local deferred constraint trigger is deliberately avoided:
    // instead force a failure in the real transactional EntityManager after renew
    // using a scoped DataSource transaction wrapper.
    const realTransaction = ds.transaction.bind(ds);
    const wrapped = {
      transaction: async (cb: (manager: any) => Promise<any>) =>
        realTransaction(async (manager) => {
          const result = await cb(manager);
          await manager.query('SELECT 1 / 0');
          return result;
        }),
    } as DataSource;
    const failing = new TenantInvitationService(wrapped, new InvitationCryptoService());
    await expect(failing.renew(tenant.id, adminId)).rejects.toThrow();
    expect((await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitation.id })).revokedAt).toBeNull();
    expect((await ds.getRepository(InvitationDeliveryOutbox).findOneByOrFail({ id: job.id })).status).toBe('PENDING');
    expect(await ds.getRepository(TenantInvitation).countBy({ tenantId: tenant.id })).toBe(1);
    expect(await ds.getRepository(InvitationDeliveryOutbox).countBy({ tenantId: tenant.id })).toBe(1);
  });

  it('serializes concurrent renewals into a consistent invitation history', async () => {
    const { tenant } = await fixture();
    const results = await Promise.allSettled([
      service.renew(tenant.id, adminId), service.renew(tenant.id, adminId),
    ]);
    // Both sequentially successful rotations and one conflict are acceptable;
    // exactly one invitation must remain open regardless.
    expect(results.some(r => r.status === 'fulfilled')).toBe(true);
    const rows = await ds.getRepository(TenantInvitation).findBy({ tenantId: tenant.id });
    expect(rows.filter(r => r.usedAt === null && r.revokedAt === null)).toHaveLength(1);
  });
});
