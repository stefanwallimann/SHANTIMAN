import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';
import { InvitationCryptoService } from './invitation-crypto.service.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const expected = 'shantiman_onboarding_it_20261218_185918';
const marker = `b4race-${randomUUID()}`;
type AuthAccess = { authorizeDelivery(id: string, attempt: number): Promise<boolean> };

describe.skipIf(!process.env.SHANTIMAN_IT_DB)('B4-B.3-B real PostgreSQL authorization versus rotation', () => {
  let ds: DataSource;
  let rotation: TenantInvitationService;
  let auth: AuthAccess;
  let adminId: string;
  let roleId: string;
  const tenantIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(async () => {
    if (process.env.SHANTIMAN_IT_DB !== expected || process.env.DB_NAME !== expected) {
      throw Error('STOP: isolated database mismatch');
    }
    if (!process.env.INVITATION_OUTBOX_KEY_HEX || !process.env.INVITATION_OUTBOX_KEY_VERSION) {
      throw Error('STOP: missing test encryption configuration');
    }
    ds = new DataSource({
      type: 'postgres', host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
      username: process.env.DB_USER, password: process.env.DB_PASSWORD, database: expected,
      entities: [Tenant, TenantInvitation, InvitationDeliveryOutbox, TenantSettings, User, Role, Permission],
      synchronize: false,
    });
    await ds.initialize();
    const [identity] = await ds.query('SELECT current_database() AS db');
    if (identity.db !== expected) throw Error('STOP: connected to unexpected database');
    const roles = await ds.getRepository(Role).find({ relations: { permissions: true } });
    const superRole = roles.find(r => r.name === 'SUPER_ADMIN' && r.permissions?.some(p => p.name === 'settings.manage'));
    const business = roles.find(r => r.name === 'BUSINESS_OWNER');
    if (!superRole || !business) throw Error('STOP: required test roles missing');
    roleId = business.id;
    const admin = await ds.getRepository(User).save({
      email: `${marker}-admin@example.invalid`, firstName: 'Synthetic', lastName: 'Admin',
      passwordHash: 'not-a-login-hash', isActive: true, emailVerified: false, roles: [superRole],
    });
    adminId = admin.id;
    userIds.push(adminId);
    const crypto = new InvitationCryptoService();
    rotation = new TenantInvitationService(ds, crypto);
    const worker = new InvitationDeliveryWorker(ds, crypto, {
      deliver: async () => { throw Error('STOP: adapter must never be invoked'); },
    });
    auth = worker as unknown as AuthAccess;
  });

  async function fixture() {
    const created = await ds.transaction(async manager => {
      const tenant = await manager.getRepository(Tenant).save({
        slug: `${marker}-${tenantIds.length}`, name: 'B4 race synthetic',
        onboardingStatus: 'INVITED', isActive: false,
      });
      const token = randomBytes(32).toString('hex');
      const invitation = await manager.getRepository(TenantInvitation).save({
        tenantId: tenant.id, email: `${marker}-${tenantIds.length}@example.invalid`, roleId,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 3600000), usedAt: null, revokedAt: null, createdBy: adminId,
      });
      const job = await manager.getRepository(InvitationDeliveryOutbox).save({
        tenantId: tenant.id, invitationId: invitation.id, deliveryType: 'TENANT_INVITATION',
        recipientEmail: invitation.email, ...new InvitationCryptoService().seal(token),
        status: 'PROCESSING', attempts: 1,
      });
      return { tenant, invitation, job };
    });
    tenantIds.push(created.tenant.id);
    return created;
  }

  async function state(tenantId: string, jobId: string) {
    const invitations = await ds.getRepository(TenantInvitation).findBy({ tenantId });
    const job = await ds.getRepository(InvitationDeliveryOutbox).findOneByOrFail({ id: jobId });
    return { invitations, job };
  }

  afterAll(async () => {
    if (!ds?.isInitialized) return;
    try {
      await ds.transaction(async manager => {
        for (const id of tenantIds) {
          const [tenant] = await manager.query(
            'SELECT id FROM tenants WHERE id=$1 AND name=$2 AND slug LIKE $3 FOR UPDATE',
            [id, 'B4 race synthetic', `${marker}%`],
          );
          if (!tenant) throw Error('STOP: unexpected tenant cleanup target');
          await manager.query('DELETE FROM invitation_delivery_outbox WHERE tenant_id=$1', [id]);
          await manager.query('DELETE FROM tenant_invitations WHERE tenant_id=$1', [id]);
          await manager.query('DELETE FROM tenant_settings WHERE tenant_id=$1', [id]);
          await manager.query('DELETE FROM tenants WHERE id=$1 AND name=$2', [id, 'B4 race synthetic']);
        }
        for (const id of userIds) {
          const [user] = await manager.query(
            'SELECT id FROM users WHERE id=$1 AND email LIKE $2 FOR UPDATE', [id, `${marker}%`],
          );
          if (!user) throw Error('STOP: unexpected user cleanup target');
          await manager.query('DELETE FROM user_roles WHERE "usersId"=$1', [id]);
          await manager.query('DELETE FROM users WHERE id=$1 AND email LIKE $2', [id, `${marker}%`]);
        }
      });
      const [counts] = await ds.query(`SELECT
        (SELECT count(*)::int FROM tenants WHERE slug LIKE $1) AS tenants,
        (SELECT count(*)::int FROM tenant_invitations WHERE email LIKE $1) AS invitations,
        (SELECT count(*)::int FROM invitation_delivery_outbox WHERE recipient_email LIKE $1) AS outbox,
        (SELECT count(*)::int FROM users WHERE email LIKE $1) AS users,
        (SELECT count(*)::int FROM user_roles ur JOIN users u ON u.id=ur."usersId" WHERE u.email LIKE $1) AS roles,
        (SELECT count(*)::int FROM tenant_settings ts JOIN tenants t ON t.id=ts.tenant_id WHERE t.slug LIKE $1) AS settings`, [`${marker}%`]);
      if (Object.values(counts).some(n => n !== 0)) throw Error('STOP: residual fixtures');
    } finally { await ds.destroy(); }
  });

  it('rotation is rejected after authorization commits', async () => {
    const { tenant, invitation, job } = await fixture();
    expect(await auth.authorizeDelivery(job.id, 1)).toBe(true);
    await expect(rotation.renew(tenant.id, adminId)).rejects.toThrow();
    const result = await state(tenant.id, job.id);
    expect(result.job.status).toBe('DELIVERY_AUTHORIZED');
    expect(result.job.authorizationAttempt).toBe(1);
    expect(result.invitations).toHaveLength(1);
    expect(result.invitations[0].id).toBe(invitation.id);
    expect(result.invitations[0].revokedAt).toBeNull();
  });

  it('authorization is rejected after rotation commits on a pending claim', async () => {
    const { tenant, invitation, job } = await fixture();
    // Rotation can only cancel PENDING; use the same claim attempt after cancellation.
    await ds.getRepository(InvitationDeliveryOutbox).update(job.id, { status: 'PENDING' });
    await rotation.renew(tenant.id, adminId);
    expect(await auth.authorizeDelivery(job.id, 1)).toBe(false);
    const result = await state(tenant.id, job.id);
    expect(result.job.status).toBe('CANCELLED');
    expect(result.job.authorizedAt).toBeNull();
    expect(result.invitations.find(i => i.id === invitation.id)?.revokedAt).not.toBeNull();
  });

  it('concurrent authorization and rotation never both succeed', async () => {
    const { tenant, invitation, job } = await fixture();
    // Both start concurrently against the same tenant/invitation/outbox rows.
    const [a, r] = await Promise.allSettled([
      auth.authorizeDelivery(job.id, 1),
      rotation.renew(tenant.id, adminId),
    ]);
    const authSucceeded = a.status === 'fulfilled' && a.value === true;
    const rotationSucceeded = r.status === 'fulfilled';
    expect(authSucceeded && rotationSucceeded).toBe(false);
    const result = await state(tenant.id, job.id);
    if (authSucceeded) {
      expect(result.job.status).toBe('DELIVERY_AUTHORIZED');
      expect(result.invitations.find(i => i.id === invitation.id)?.revokedAt).toBeNull();
    } else {
      expect(rotationSucceeded).toBe(false);
      expect(result.job.status).toBe('PROCESSING');
    }
    expect(result.invitations.filter(i => i.usedAt === null && i.revokedAt === null)).toHaveLength(1);
  });
});
