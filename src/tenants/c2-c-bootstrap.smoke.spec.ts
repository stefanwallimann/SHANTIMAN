/**
 * SHANTIMAN C.2-C bootstrap-only smoke test.
 * No invitation creation, fixtures, DB writes, HTTP requests or mail worker.
 * Requires explicit opt-in and a named isolated database for a read-only identity check.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import * as dotenv from 'dotenv';
import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TenantsController } from './tenants.controller.js';
import { TenantsService } from './tenants.service.js';
import { TenantInvitationService } from './tenant-invitation.service.js';
import { JwtStrategy } from '../auth/strategies/jwt.strategy.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { User } from '../users/entities/user.entity.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantUser } from './entities/tenant-user.entity.js';

const database = process.env.SHANTIMAN_IT_DB;
const safe = /^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/;

describe.skipIf(process.env.SHANTIMAN_C2C_BOOTSTRAP_OPT_IN !== 'YES')(
  'C.2-C isolated NestJS bootstrap smoke (read-only)', () => {
    let app: INestApplication | undefined;
    let ds: DataSource | undefined;
    let previousSecret: string | undefined;
    let changedSecret = false;

    beforeAll(async () => {
      if (!database || !safe.test(database)) {
        throw new Error('STOP: unsafe isolated database name');
      }
      dotenv.config({ path: '/app/.env', quiet: true });
      ds = new DataSource({
        type: 'postgres',
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database,
        synchronize: false,
      });
      await ds.initialize();
      const [identity] = await ds.query('SELECT current_database() AS db');
      if (identity?.db !== database) throw new Error('STOP: database mismatch');
      const [counts] = await ds.query(`SELECT
        (SELECT count(*)::int FROM tenants) tenants,
        (SELECT count(*)::int FROM tenant_settings) settings,
        (SELECT count(*)::int FROM tenant_invitations) invitations,
        (SELECT count(*)::int FROM invitation_delivery_outbox) outbox,
        (SELECT count(*)::int FROM users) users,
        (SELECT count(*)::int FROM tenant_users) memberships,
        (SELECT count(*)::int FROM tenant_user_roles) assignments`);
      if (Object.values(counts).some(value => Number(value) !== 0)) {
        throw new Error('STOP: isolated database contains test records');
      }

      previousSecret = process.env.JWT_SECRET;
      const temporarySecret = randomBytes(48).toString('hex');
      process.env.JWT_SECRET = temporarySecret;
      changedSecret = true;

      // Deliberately non-persistent repositories. JwtStrategy is real.
      const noRead = { findOne: async () => null };
      const denyWrites = {
        create: async () => {
          throw new Error('STOP: unexpected create operation');
        },
        save: async () => {
          throw new Error('STOP: unexpected save operation');
        },
        update: async () => {
          throw new Error('STOP: unexpected update operation');
        },
        remove: async () => {
          throw new Error('STOP: unexpected remove operation');
        },
        delete: async () => {
          throw new Error('STOP: unexpected delete operation');
        },
      };
      @Module({
        imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
        controllers: [TenantsController],
        providers: [
          Reflector,
          { provide: ConfigService, useValue: { get: (key: string) => key === 'JWT_SECRET' ? temporarySecret : undefined } },
          { provide: getRepositoryToken(User), useValue: noRead },
          { provide: getRepositoryToken(Tenant), useValue: noRead },
          { provide: getRepositoryToken(TenantUser), useValue: noRead },
          { provide: TenantRoleResolverService, useValue: { resolve: async () => ({ roles: [], permissions: [] }) } },
          { provide: TenantsService, useValue: denyWrites },
          { provide: TenantInvitationService, useValue: denyWrites },
          JwtStrategy, JwtAuthGuard, RolesGuard, PermissionsGuard,
        ],
      })
      class SmokeModule {}

      app = await NestFactory.create(SmokeModule, {
        logger: ['error'],
        abortOnError: false,
      });
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
      await app.init(); // No listen(), no TCP port, no HTTP requests.
    }, 30000);

    afterAll(async () => {
      const errors: string[] = [];
      try { if (app) await app.close(); }
      catch { errors.push('nest-close'); }
      try { if (ds?.isInitialized) await ds.destroy(); }
      catch { errors.push('db-close'); }
      if (changedSecret) {
        if (previousSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = previousSecret;
      }
      if (errors.length) throw new Error(`Smoke teardown failed: ${errors.join(', ')}`);
    }, 30000);

    it('resolves controller, JWT strategy and authorization guards', () => {
      expect(app).toBeDefined();
      expect(app!.get(TenantsController)).toBeInstanceOf(TenantsController);
      expect(app!.get(JwtStrategy)).toBeInstanceOf(JwtStrategy);
      expect(app!.get(JwtAuthGuard)).toBeInstanceOf(JwtAuthGuard);
      expect(app!.get(RolesGuard)).toBeInstanceOf(RolesGuard);
      expect(app!.get(PermissionsGuard)).toBeInstanceOf(PermissionsGuard);
    });
  },
);
