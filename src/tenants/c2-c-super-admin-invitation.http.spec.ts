/** SHANTIMAN C.2-C-B V3.4: unique tenant marker and exact cleanup.
 * NOT YET EXECUTION-VERIFIED. Do not enable opt-in until fixture and cleanup review.
 */
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import * as dotenv from 'dotenv';
import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TenantsController } from './tenants.controller.js';
import { TenantsService } from './tenants.service.js';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { InvitationCryptoService } from './invitation-crypto.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { TenantUser } from './entities/tenant-user.entity.js';
import { TenantUserRole } from './entities/tenant-user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const database = process.env.SHANTIMAN_IT_DB;
const safe = /^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/;
const countSql = `SELECT
 (SELECT count(*)::int FROM tenants) tenants,
 (SELECT count(*)::int FROM tenant_settings) settings,
 (SELECT count(*)::int FROM tenant_invitations) invitations,
 (SELECT count(*)::int FROM invitation_delivery_outbox) outbox,
 (SELECT count(*)::int FROM users) users,
 (SELECT count(*)::int FROM tenant_users) members,
 (SELECT count(*)::int FROM tenant_user_roles) assignments`;

describe.skipIf(process.env.SHANTIMAN_C2C_HTTP201_V34_OPT_IN !== 'REVIEWED_AND_APPROVED')(
  'C.2-C-B real SUPER_ADMIN invitation HTTP 201', () => {
    let ds: DataSource;
    let app: INestApplication;
    let base: string;
    let adminId: string | undefined;
    let testRoleId: string | undefined;
    let testPermissionId: string | undefined;
    let tenantId: string | undefined;
    let invitationId: string | undefined;
    let token: string;
    const adminEmail = `c2-admin-${randomUUID()}@example.invalid`;
    const ownerEmail = `c2-owner-${randomUUID()}@example.invalid`;
    const studioName = `C2 Synthetic ${randomUUID()} Studio`;
    let oldJwt: string | undefined;
    let oldKey: string | undefined;
    let oldVersion: string | undefined;

    async function verifyDb() {
      if (!ds?.isInitialized || !database || !safe.test(database)) {
        throw new Error('STOP: unsafe integration database');
      }
      const [row] = await ds.query('SELECT current_database() AS db');
      if (row?.db !== database) throw new Error('STOP: database identity mismatch');
    }
    async function counts() {
      await verifyDb();
      const [row] = await ds.query(countSql);
      return row as Record<string, number>;
    }
    async function post(body: object, authorization?: string) {
      return fetch(`${base}/tenants/invitations`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(authorization ? { authorization } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
    }

    beforeAll(async () => {
      if (!database || !safe.test(database)) throw new Error('STOP: unsafe SHANTIMAN_IT_DB');
      dotenv.config({ path: '/app/.env', quiet: true });
      ds = new DataSource({
        type: 'postgres', host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT), username: process.env.DB_USER,
        password: process.env.DB_PASSWORD, database,
        entities: [Tenant, TenantSettings, TenantInvitation,
          InvitationDeliveryOutbox, TenantUser, TenantUserRole,
          User, Role, Permission],
        synchronize: false,
      });
      await ds.initialize();
      const before = await counts();
      if (Object.values(before).some(v => Number(v) !== 0)) {
        throw new Error('STOP: isolated DB not empty; no writes allowed');
      }
      // The test DB must already contain the canonical BUSINESS_OWNER role.
      // Only missing SUPER_ADMIN and settings.manage are created by this test.
      const ownerRole = await ds.getRepository(Role).findOneBy({ name: 'BUSINESS_OWNER' });
      if (!ownerRole) throw new Error('STOP: BUSINESS_OWNER seed missing');
      const existingRole = await ds.getRepository(Role).findOneBy({ name: 'SUPER_ADMIN' });
      const existingPermission = await ds.getRepository(Permission).findOneBy({ name: 'settings.manage' });
      // Fail closed rather than modify any pre-existing authority fixtures.
      if (existingRole || existingPermission) {
        throw new Error('STOP: unexpected platform fixture already exists');
      }
      // Create role, permission, relation AND administrator in one transaction.
      // Record fixture IDs only after the transaction commits.
      const created = await ds.transaction(async manager => {
        const permission = await manager.getRepository(Permission).save(
          manager.getRepository(Permission).create({ name: 'settings.manage' }),
        );
        const role = await manager.getRepository(Role).save(
          manager.getRepository(Role).create({ name: 'SUPER_ADMIN' }),
        );
        await manager.getRepository(Role).createQueryBuilder()
          .relation(Role, 'permissions').of(role.id).add(permission.id);
        const admin = await manager.getRepository(User).save(
          manager.getRepository(User).create({
            email: adminEmail, firstName: 'C2', lastName: 'TestAdmin',
            passwordHash: 'synthetic-not-for-login', isActive: true,
            emailVerified: true,
          }),
        );
        await manager.getRepository(User).createQueryBuilder()
          .relation(User, 'roles').of(admin.id).add(role.id);
        return { roleId: role.id, permissionId: permission.id, adminId: admin.id };
      });
      testRoleId = created.roleId;
      testPermissionId = created.permissionId;
      adminId = created.adminId;
      oldJwt = process.env.JWT_SECRET;
      oldKey = process.env.INVITATION_OUTBOX_KEY_HEX;
      oldVersion = process.env.INVITATION_OUTBOX_KEY_VERSION;
      process.env.JWT_SECRET = randomBytes(48).toString('hex');
      process.env.INVITATION_OUTBOX_KEY_HEX = randomBytes(32).toString('hex');
      process.env.INVITATION_OUTBOX_KEY_VERSION = 'c2-test';

      const testDs = ds;
      @Module({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          PassportModule.register({ defaultStrategy: 'jwt' }),
          JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '5m' } }),
        ],
        controllers: [TenantsController],
        providers: [
          JwtStrategy, RolesGuard, PermissionsGuard,
          { provide: TenantRoleResolverService, useValue: { resolve: async () => ({ roles: [], permissions: [] }) } },
          { provide: DataSource, useValue: testDs },
          { provide: getRepositoryToken(User), useValue: testDs.getRepository(User) },
          { provide: getRepositoryToken(Tenant), useValue: testDs.getRepository(Tenant) },
          { provide: getRepositoryToken(TenantUser), useValue: testDs.getRepository(TenantUser) },
          { provide: TenantsService, useValue: {} },
          InvitationCryptoService, TenantInvitationService,
        ],
      })
      class C2IsolatedModule {}
      app = await NestFactory.create(C2IsolatedModule, {
        logger: ['error'],
        abortOnError: false,
      });
      app.useGlobalPipes(new ValidationPipe({
        whitelist: true, forbidNonWhitelisted: true, transform: true,
      }));
      await app.listen(0, '127.0.0.1');
      const address = app.getHttpServer().address();
      if (!address || typeof address === 'string') throw new Error('No HTTP test port');
      base = `http://127.0.0.1:${address.port}`;
      token = app.get(JwtService).sign({ sub: adminId, tenantId: null });
    }, 30000);

    afterAll(async () => {
      const failures: string[] = [];
      const attempt = async (label: string, action: () => Promise<unknown>) => {
        try { await action(); }
        catch { failures.push(label); } // Never print tokens, SQL parameters or secrets.
      };
      await attempt('http-close', async () => { if (app) await app.close(); });
      try {
        if (ds?.isInitialized) {
          let safeIdentity = false;
          await attempt('db-identity', async () => {
            await verifyDb();
            safeIdentity = true;
          });
          if (safeIdentity) {
            // Only unique, synthetic addresses and exact generated IDs are eligible.
            let invitationRows: Array<{ id: string; tenant_id: string }> = [];
            await attempt('invitation-lookup', async () => {
              invitationRows = await ds.query(
                'SELECT id, tenant_id FROM tenant_invitations WHERE email=$1', [ownerEmail],
              );
              if (invitationRows.length > 1) throw new Error('ambiguous invitation');
              if (invitationRows.length === 1) {
                invitationId = invitationRows[0].id;
                tenantId = invitationRows[0].tenant_id;
              }
            });
            // Recover a tenant even if invitation creation or HTTP response failed.
            await attempt('tenant-lookup', async () => {
              const rows: Array<{ id: string }> = await ds.query(
                'SELECT id FROM tenants WHERE name=$1',
                [studioName],
              );
              if (rows.length > 1) throw new Error('ambiguous tenant');
              if (!tenantId && rows.length === 1) tenantId = rows[0].id;
            });
            if (invitationId) {
              await attempt('outbox-delete', async () => {
                await ds.query('DELETE FROM invitation_delivery_outbox WHERE invitation_id=$1', [invitationId]);
              });
              await attempt('invitation-delete', async () => {
                await ds.query('DELETE FROM tenant_invitations WHERE id=$1 AND email=$2', [invitationId, ownerEmail]);
              });
            }
            if (tenantId) {
              await attempt('settings-delete', async () => {
                await ds.query('DELETE FROM tenant_settings WHERE tenant_id=$1', [tenantId]);
              });
              await attempt('tenant-delete', async () => {
                await ds.query('DELETE FROM tenants WHERE id=$1 AND name=$2', [tenantId, studioName]);
              });
            }
            let recoveredAdminId: string | undefined = adminId;
            await attempt('admin-lookup', async () => {
              const user = await ds.getRepository(User).findOneBy({ email: adminEmail });
              if (user) recoveredAdminId = user.id;
            });
            if (recoveredAdminId && testRoleId) {
              await attempt('admin-role-unlink', async () => {
                await ds.getRepository(User).createQueryBuilder()
                  .relation(User, 'roles').of(recoveredAdminId).remove(testRoleId);
              });
            }
            if (recoveredAdminId) {
              await attempt('admin-delete', async () => {
                await ds.query('DELETE FROM users WHERE id=$1 AND email=$2', [recoveredAdminId, adminEmail]);
              });
            }
            if (testRoleId && testPermissionId) {
              await attempt('role-permission-unlink', async () => {
                await ds.getRepository(Role).createQueryBuilder()
                  .relation(Role, 'permissions').of(testRoleId).remove(testPermissionId);
              });
            }
            if (testRoleId) {
              await attempt('role-delete', async () => {
                await ds.getRepository(Role).delete({ id: testRoleId, name: 'SUPER_ADMIN' });
              });
            }
            if (testPermissionId) {
              await attempt('permission-delete', async () => {
                await ds.getRepository(Permission).delete({ id: testPermissionId, name: 'settings.manage' });
              });
            }
            // Always run final checks even after an earlier cleanup failure.
            await attempt('final-counts', async () => {
              const remaining = await counts();
              if (Object.values(remaining).some(v => Number(v) !== 0)) {
                throw new Error('remaining records');
              }
              const [fixtures] = await ds.query(`SELECT
                (SELECT count(*)::int FROM roles WHERE name='SUPER_ADMIN') AS roles,
                (SELECT count(*)::int FROM permissions WHERE name='settings.manage') AS permissions`);
              if (Number(fixtures.roles) !== 0 || Number(fixtures.permissions) !== 0) {
                throw new Error('remaining fixtures');
              }
            });
          }
        }
      } finally {
        await attempt('db-close', async () => {
          if (ds?.isInitialized) await ds.destroy();
        });
        for (const [key, value] of [
          ['JWT_SECRET', oldJwt], ['INVITATION_OUTBOX_KEY_HEX', oldKey],
          ['INVITATION_OUTBOX_KEY_VERSION', oldVersion],
        ] as const) {
          if (value === undefined) delete process.env[key];
          else process.env[key] = value;
        }
      }
      if (failures.length) {
        throw new Error(`C2 cleanup FAILED at: ${failures.join(', ')}`);
      }
    }, 30000);

    it('requires JWT and rejects invalid credentials', async () => {
      const body = { studioName, ownerEmail };
      expect((await post(body)).status).toBe(401);
      expect((await post(body, 'Bearer invalid-test-jwt')).status).toBe(401);
      expect(Number((await counts()).tenants)).toBe(0);
    });

    it('creates an inactive invited tenant and encrypted pending delivery', async () => {
      const response = await post({ studioName, ownerEmail }, `Bearer ${token}`);
      expect(response.status).toBe(201);
      const data = await response.json() as Record<string, unknown>;
      expect(data.onboardingStatus).toBe('INVITED');
      expect(data.isActive).toBe(false);
      expect(data.deliveryStatus).toBe('PENDING');
      expect(data).not.toHaveProperty('token');
      tenantId = String(data.tenantId);
      invitationId = String(data.invitationId);
      const tenant = await ds.getRepository(Tenant).findOneByOrFail({ id: tenantId });
      expect(tenant.isActive).toBe(false);
      expect(tenant.onboardingStatus).toBe('INVITED');
      expect(await ds.getRepository(TenantSettings).countBy({ tenantId })).toBe(1);
      const invitation = await ds.getRepository(TenantInvitation).findOneByOrFail({ id: invitationId });
      expect(invitation.email).toBe(ownerEmail);
      expect(invitation.tokenHash).toMatch(/^[a-f0-9]{64}$/);
      const outbox = await ds.getRepository(InvitationDeliveryOutbox).findOneByOrFail({ invitationId });
      expect(outbox.status).toBe('PENDING');
      expect(outbox.ciphertext).toBeTruthy();
      expect(outbox.iv).toBeTruthy();
      expect(outbox.authTag).toBeTruthy();
      expect(outbox.keyVersion).toBe('c2-test');
      const duplicate = await post({ studioName, ownerEmail }, `Bearer ${token}`);
      expect(duplicate.status).toBe(409);
      expect(await ds.getRepository(TenantInvitation).countBy({ tenantId })).toBe(1);
    });
  },
);
