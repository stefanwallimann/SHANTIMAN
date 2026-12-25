import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import { TenantRegistrationService } from './tenant-registration.service.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { TenantInvitation } from '../tenants/entities/tenant-invitation.entity.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const database = process.env.SHANTIMAN_IT_DB;
const safe = /^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/;

describe.skipIf(!database)('Tenant Registration PostgreSQL ISOLATED Integration', () => {
  let ds: DataSource;
  let service: TenantRegistrationService;
  let businessRoleId: string;
  let ownerSeedId: string | undefined;
  let tenantId: string | undefined;
  let invitationId: string | undefined;
  let ownerId: string | undefined;
  const seedEmail = `pg-owner-seed-${randomUUID()}@example.invalid`;
  const samplePassword = 'Test-Opaque-Password-1234!';
  const ownerEmail = `pg-register-${randomUUID()}@example.invalid`;

  beforeAll(async () => {
    if (!database || !safe.test(database)) throw new Error('Refusing non-isolated DB');
    dotenv.config({ path: '/app/.env', quiet: true });
    ds = new DataSource({
      type: 'postgres', host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
      username: process.env.DB_USER, password: process.env.DB_PASSWORD, database,
      entities: [Tenant, TenantInvitation, TenantUser, TenantUserRole, User, Role, Permission],
      synchronize: false,
    });
    await ds.initialize();
    const [identity] = await ds.query('select current_database() as name');
    if (identity.name !== database || !safe.test(identity.name)) throw new Error('Database identity mismatch');
    const role = await ds.getRepository(Role).findOneBy({ name: 'BUSINESS_OWNER' });
    if (!role) throw new Error('Test DB does not contain BUSINESS_OWNER role');
    businessRoleId = role.id;
    service = new TenantRegistrationService(ds);
  });

  async function fixture() {
    await cleanup();
    const seed = await ds.getRepository(User).save({
      email: seedEmail, firstName: 'Isolated', lastName: 'Seed',
      passwordHash: 'not-a-login-hash', isActive: false, emailVerified: false,
    });
    ownerSeedId = seed.id;
    const tenant = await ds.getRepository(Tenant).save({
      slug: `pgreg-${randomUUID()}`, name: 'PG isolated test studio',
      onboardingStatus: 'INVITED', isActive: false,
    });
    tenantId = tenant.id;
    const token = randomBytes(48).toString('base64url');
    const invitation = await ds.getRepository(TenantInvitation).save({
      tenantId, email: ownerEmail, roleId: businessRoleId, createdBy: ownerSeedId,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 1_800_000), usedAt: null, revokedAt: null,
    });
    invitationId = invitation.id;
    return token;
  }

  function payload(token: string) {
    return {
      token, firstName: 'Frontend', lastName: 'Test Owner',
      password: samplePassword, passwordConfirmation: samplePassword,
      studioEmail: 'pg-studio@example.invalid', street: 'Teststrasse 1',
      zipCode: '6460', city: 'Altdorf', country: 'CH', phone: '+41000000000',
    };
  }

  async function cleanup() {
    if (!ds?.isInitialized) return;
    // Restrict every deletion to identifiers owned by this test.
    const user = await ds.getRepository(User).findOneBy({ email: ownerEmail });
    if (user) ownerId = user.id;
    if (tenantId) {
      await ds.query('DELETE FROM tenant_user_roles WHERE tenant_id = $1', [tenantId]);
      await ds.query('DELETE FROM tenant_users WHERE tenant_id = $1', [tenantId]);
      if (invitationId) await ds.query('DELETE FROM invitation_delivery_outbox WHERE invitation_id = $1', [invitationId]);
      if (invitationId) await ds.query('DELETE FROM tenant_invitations WHERE id = $1 AND tenant_id = $2', [invitationId, tenantId]);
      await ds.query('DELETE FROM tenant_settings WHERE tenant_id = $1', [tenantId]);
      await ds.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
    }
    if (ownerId) await ds.query('DELETE FROM users WHERE id = $1 AND email = $2', [ownerId, ownerEmail]);
    if (ownerSeedId) await ds.query('DELETE FROM users WHERE id = $1 AND email = $2', [ownerSeedId, seedEmail]);
    tenantId = invitationId = ownerId = ownerSeedId = undefined;
  }

  afterEach(async () => { await cleanup(); });
  afterAll(async () => {
    try { await cleanup(); } finally { if (ds?.isInitialized) await ds.destroy(); }
  });

  it('persists tenant-role-owner and leaves tenant inactive', async () => {
    const token = await fixture();
    expect(await service.complete(payload(token))).toEqual({ status: 'WAITING_FOR_APPROVAL' });
    const tenant = await ds.getRepository(Tenant).findOneByOrFail({ id: tenantId });
    expect(tenant.isActive).toBe(false);
    expect(tenant.onboardingStatus).toBe('WAITING_FOR_APPROVAL');
    const owner = await ds.getRepository(User).findOneByOrFail({ email: ownerEmail });
    expect(await bcrypt.compare(samplePassword, owner.passwordHash)).toBe(true);
    expect(await ds.getRepository(TenantUser).findOneBy({ tenantId: tenantId!, userId: owner.id })).not.toBeNull();
    expect(await ds.getRepository(TenantUserRole).findOneBy({ tenantId: tenantId!, userId: owner.id, roleId: businessRoleId })).not.toBeNull();
    const invitation = await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitationId });
    expect(invitation.usedAt).not.toBeNull();
    await expect(service.complete(payload(token))).rejects.toThrow();
  });

  it('rolls back user and membership after a late database error', async () => {
    const token = await fixture();
    const invalid = { ...payload(token), studioEmail: `${'a'.repeat(260)}@example.invalid` };
    await expect(service.complete(invalid)).rejects.toThrow();
    expect(await ds.getRepository(User).findOneBy({ email: ownerEmail })).toBeNull();
    expect(await ds.getRepository(TenantUser).countBy({ tenantId: tenantId! })).toBe(0);
    expect((await ds.getRepository(Tenant).findOneByOrFail({ id: tenantId })).onboardingStatus).toBe('INVITED');
    expect((await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitationId })).usedAt).toBeNull();
  });

  it('allows exactly one of two concurrent submissions', async () => {
    const token = await fixture();
    const results = await Promise.allSettled([service.complete(payload(token)), service.complete(payload(token))]);
    expect(results.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(x => x.status === 'rejected')).toHaveLength(1);
    expect(await ds.getRepository(User).countBy({ email: ownerEmail })).toBe(1);
    expect(await ds.getRepository(TenantUserRole).countBy({ tenantId: tenantId! })).toBe(1);
  });
});
