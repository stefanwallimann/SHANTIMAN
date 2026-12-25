import { LoginLimiter } from '../auth/login-limiter.service.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TenantRegistrationController } from './tenant-registration.controller.js';
import { TenantRegistrationService } from './tenant-registration.service.js';
import { TenantRegistrationLimiter } from './tenant-registration-limiter.service.js';
import { AuthController } from '../auth/auth.controller.js';
import { AuthService } from '../auth/auth.service.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { TenantInvitation } from '../tenants/entities/tenant-invitation.entity.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const database = process.env.SHANTIMAN_IT_DB;
const safe = /^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/;
const ownerEmail = `http-owner-${randomUUID()}@example.invalid`;
const seedEmail = `http-seed-${randomUUID()}@example.invalid`;
const pass = 'ShantimanIsolatedE2E123!';

describe.skipIf(!database)('B.3.5 isolated HTTP E2E', () => {
  let ds: DataSource;
  let app: INestApplication;
  let base: string;
  let tenantId: string | undefined;
  let seedId: string | undefined;
  let invId: string | undefined;
  let userId: string | undefined;
  let invitationToken: string;
  let issuedTokens = 0;

  beforeAll(async () => {
    if (!database || !safe.test(database)) throw new Error('FATAL: untrusted test database');
    dotenv.config({ path: '/app/.env', quiet: true });
    ds = new DataSource({
      type: 'postgres', host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
      username: process.env.DB_USER, password: process.env.DB_PASSWORD, database,
      entities: [Tenant, TenantInvitation, TenantUser, TenantUserRole, User, Role, Permission],
      synchronize: false,
    });
    await ds.initialize();
    const [identity] = await ds.query('SELECT current_database() AS db');
    if (identity?.db !== database || !safe.test(identity?.db)) throw new Error('DB identity mismatch');
    const [counts] = await ds.query(`SELECT
      (SELECT count(*)::int FROM tenants) tenants,
      (SELECT count(*)::int FROM users) users,
      (SELECT count(*)::int FROM tenant_invitations) invitations,
      (SELECT count(*)::int FROM tenant_users) members,
      (SELECT count(*)::int FROM tenant_user_roles) assignments`);
    if (Object.values(counts).some(value => Number(value) !== 0)) {
      throw new Error('Refusing to write: isolated DB holds existing user/tenant records');
    }
    const role = await ds.getRepository(Role).findOneBy({ name: 'BUSINESS_OWNER' });
    if (!role) throw new Error('BUSINESS_OWNER role missing in isolated DB');

    invitationToken = randomBytes(48).toString('base64url');
    // Seed transaction is atomic. All new records are synthetic.
    await ds.transaction(async m => {
      const seed = await m.getRepository(User).save({
        email: seedEmail, firstName: 'E2E', lastName: 'Seed',
        passwordHash: 'not-a-real-login', isActive: false, emailVerified: false,
      });
      seedId = seed.id;
      const tenant = await m.getRepository(Tenant).save({
        name: 'Isolated HTTP Teststudio', slug: `http-e2e-${randomUUID()}`,
        onboardingStatus: 'INVITED', isActive: false,
      });
      tenantId = tenant.id;
      const invitation = await m.getRepository(TenantInvitation).save({
        tenantId: tenant.id, email: ownerEmail, roleId: role.id, createdBy: seed.id,
        tokenHash: createHash('sha256').update(invitationToken).digest('hex'),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000), usedAt: null, revokedAt: null,
      });
      invId = invitation.id;
    });

    // Dedicated Nest HTTP instance: controller/service implementations are real,
    // only AuthService's data access dependencies and JWT signer are adapted to test DB.
    const usersService = { findByEmail: async (email: string) => {
      const user = await ds.getRepository(User).findOneBy({ email });
      return user ? Object.assign(user, { roles: [] }) : null;
    } };
    const jwtService = { signAsync: async () => { issuedTokens++; return 'SHOULD-NOT-BE-ISSUED'; } };
    const tenantResolver = { resolve: async () => ({ roles: ['BUSINESS_OWNER'], permissions: [] }) };
    const auth = new AuthService(usersService as never, jwtService as never,
      ds.getRepository(TenantUser), tenantResolver as never, ds.getRepository(Tenant),
      new LoginLimiter());
    @Module({
      controllers: [TenantRegistrationController, AuthController],
      providers: [
        { provide: DataSource, useValue: ds },
        TenantRegistrationService, TenantRegistrationLimiter,
        { provide: AuthService, useValue: auth },
      ],
    })
    class IsolatedHttpModule {}
    app = await NestFactory.create(IsolatedHttpModule, { logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address();
    if (!addr || typeof addr === 'string') throw new Error('No ephemeral TCP port');
    base = `http://127.0.0.1:${addr.port}`;
  }, 30000);

  afterAll(async () => {
    try {
      if (app) await app.close();
      if (ds?.isInitialized) {
        // Refuse delete unless connected to the designated isolated database.
        const [identity] = await ds.query('SELECT current_database() AS db');
        if (identity?.db !== database || !safe.test(identity?.db)) throw new Error('Unsafe cleanup database');
        const owner = await ds.getRepository(User).findOneBy({ email: ownerEmail });
        if (owner) userId = owner.id;
        if (tenantId) {
          await ds.query('DELETE FROM tenant_user_roles WHERE tenant_id = $1', [tenantId]);
          await ds.query('DELETE FROM tenant_users WHERE tenant_id = $1', [tenantId]);
          if (invId) await ds.query('DELETE FROM invitation_delivery_outbox WHERE invitation_id = $1', [invId]);
          if (invId) await ds.query('DELETE FROM tenant_invitations WHERE id = $1 AND tenant_id = $2', [invId, tenantId]);
          await ds.query('DELETE FROM tenant_settings WHERE tenant_id = $1', [tenantId]);
          await ds.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
        }
        if (userId) await ds.query('DELETE FROM users WHERE id = $1 AND email = $2', [userId, ownerEmail]);
        if (seedId) await ds.query('DELETE FROM users WHERE id = $1 AND email = $2', [seedId, seedEmail]);
      }
    } finally { if (ds?.isInitialized) await ds.destroy(); }
  }, 30000);

  async function request(path: string, method = 'GET', body?: object, headers: Record<string, string> = {}) {
    return fetch(`${base}${path}`, {
      method, headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10000),
    });
  }
  function payload() {
    return {
      token: invitationToken, firstName: 'HTTP', lastName: 'Owner',
      password: pass, passwordConfirmation: pass,
      studioEmail: 'e2e-studio@example.invalid', street: 'Testweg 1',
      zipCode: '6460', city: 'Altdorf', country: 'CH', phone: '+41000000000',
    };
  }

  it('exposes validation through real HTTP without JWT, but never prints a token', async () => {
    const missing = await request('/tenant-registration/validate');
    expect(missing.status).toBe(400);
    const good = await request('/tenant-registration/validate', 'GET', undefined, {
      'x-invitation-token': invitationToken,
    });
    expect(good.status).toBe(200);
    const text = await good.text();
    expect(text).toContain('Isolated HTTP Teststudio');
    expect(text).not.toContain(invitationToken);
  });

  it('registers through HTTP, blocks login before approval and rejects token reuse', async () => {
    const complete = await request('/tenant-registration/complete', 'POST', payload());
    expect(complete.status).toBe(201);
    expect(await complete.json()).toEqual({ status: 'WAITING_FOR_APPROVAL' });
    const tenant = await ds.getRepository(Tenant).findOneByOrFail({ id: tenantId });
    expect(tenant.isActive).toBe(false);
    expect(tenant.onboardingStatus).toBe('WAITING_FOR_APPROVAL');
    const user = await ds.getRepository(User).findOneByOrFail({ email: ownerEmail });
    expect(await bcrypt.compare(pass, user.passwordHash)).toBe(true);
    expect(await ds.getRepository(TenantUser).countBy({ tenantId: tenantId!, userId: user.id })).toBe(1);
    expect(await ds.getRepository(TenantUserRole).countBy({ tenantId: tenantId!, userId: user.id })).toBe(1);
    const login = await request('/auth/login', 'POST', { email: ownerEmail, password: pass });
    expect(login.status).toBe(403);
    expect((await login.text())).not.toContain('accessToken');
    expect(issuedTokens).toBe(0);
    const reuse = await request('/tenant-registration/complete', 'POST', payload());
    expect(reuse.status).toBe(404);
    expect(await ds.getRepository(User).countBy({ email: ownerEmail })).toBe(1);
  });
});
