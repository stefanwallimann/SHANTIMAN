import {
  describe,
  it,
  expect,
} from 'vitest';

import { DataSource } from 'typeorm';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';

import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { StudioRolesService } from './studio-roles.service.js';

const EXPECTED_DB = 'shantiman_permissions_it';

const enabled =
  process.env.SHANTIMAN_PERMISSION_PG_TEST === '1';

describe.skipIf(!enabled)(
  'StudioRoles real PostgreSQL permission assignment',
  () => {
    it('connects only to the isolated permission database', async () => {
      const env = parse(readFileSync('/app/.env'));

      const dataSource = new DataSource({
        type: 'postgres',
        host: env.DB_HOST,
        port: Number(env.DB_PORT),
        username: env.DB_USER,
        password: env.DB_PASSWORD,
        database: EXPECTED_DB,
        synchronize: false,
        logging: false,
        entities: [
          Role,
          Permission,
          TenantUserRole,
        ],
      });

      try {
        await dataSource.initialize();

        const result = await dataSource.query(
          'SELECT current_database() AS name',
        );

        expect(result[0]?.name).toBe(EXPECTED_DB);
      } finally {
        if (dataSource.isInitialized) {
          await dataSource.destroy();
        }
      }
    });
    it('persists delegable permission for own studio role', async () => {
      const env = parse(readFileSync('/app/.env'));

      const ds = new DataSource({
        type: 'postgres',
        host: env.DB_HOST,
        port: Number(env.DB_PORT),
        username: env.DB_USER,
        password: env.DB_PASSWORD,
        database: EXPECTED_DB,
        synchronize: false,
        logging: false,
        entities: [Role, Permission, TenantUserRole],
      });

      const tenantId = '11111111-1111-4111-8111-111111111111';
      const userId = '22222222-2222-4222-8222-222222222222';
      const ownerRoleId = '33333333-3333-4333-8333-333333333333';
      const studioRoleId = '44444444-4444-4444-8444-444444444444';
      const permissionId = '55555555-5555-4555-8555-555555555555';

      let testDataCreated = false;

      try {
        await ds.initialize();

        const identity = await ds.query(
          'SELECT current_database() AS name',
        );

        if (identity[0]?.name !== EXPECTED_DB) {
          throw new Error('UNSAFE DATABASE TARGET');
        }

        const counts = await ds.query(`
          SELECT
            (SELECT COUNT(*) FROM tenants) AS tenants,
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM roles) AS roles,
            (SELECT COUNT(*) FROM permissions) AS permissions
        `);

        if (
          Number(counts[0].tenants) !== 0 ||
          Number(counts[0].users) !== 0 ||
          Number(counts[0].roles) !== 0 ||
          Number(counts[0].permissions) !== 0
        ) {
          throw new Error('TEST DATABASE NOT EMPTY');
        }

        await ds.transaction(async (manager) => {
          await manager.query(
            `INSERT INTO tenants (id, slug, name)
             VALUES ($1, 'permission-it-studio', 'Permission IT Studio')`,
            [tenantId],
          );

          await manager.query(
            `INSERT INTO users
             (id, email, "passwordHash", "firstName", "lastName")
             VALUES ($1, 'permission-it@example.invalid',
                     'synthetic', 'Test', 'Owner')`,
            [userId],
          );

          await manager.query(
            `INSERT INTO roles
             (id, name, tenant_id, is_system_role)
             VALUES
             ($1, 'BUSINESS_OWNER', NULL, true),
             ($2, 'TEST_STUDIO_ROLE', $3, false)`,
            [ownerRoleId, studioRoleId, tenantId],
          );

          await manager.query(
            `INSERT INTO permissions
             (id, name, is_studio_delegable)
             VALUES ($1, 'courses.manage_studio', true)`,
            [permissionId],
          );

          await manager.query(
            `INSERT INTO tenant_user_roles
             (tenant_id, user_id, role_id)
             VALUES ($1, $2, $3)`,
            [tenantId, userId, ownerRoleId],
          );
        });

        testDataCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        const result = await service.setPermissions(
          tenantId,
          userId,
          studioRoleId,
          [permissionId],
        );

        expect(result.map((p) => p.id)).toEqual([permissionId]);

        const persisted = await ds.query(
          `SELECT permission_id
           FROM role_permissions
           WHERE role_id = $1`,
          [studioRoleId],
        );

        expect(persisted.map((r: any) => r.permission_id))
          .toEqual([permissionId]);

      } finally {
        if (ds.isInitialized) {
          try {
            if (testDataCreated) {
              await ds.transaction(async (manager) => {
                await manager.query(
                  'DELETE FROM role_permissions WHERE role_id = $1',
                  [studioRoleId],
                );
                await manager.query(
                  'DELETE FROM tenant_user_roles WHERE tenant_id = $1 AND user_id = $2',
                  [tenantId, userId],
                );
                await manager.query(
                  'DELETE FROM roles WHERE id IN ($1, $2)',
                  [studioRoleId, ownerRoleId],
                );
                await manager.query(
                  'DELETE FROM permissions WHERE id = $1',
                  [permissionId],
                );
                await manager.query(
                  'DELETE FROM users WHERE id = $1',
                  [userId],
                );
                await manager.query(
                  'DELETE FROM tenants WHERE id = $1',
                  [tenantId],
                );
              });
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

  },
);
