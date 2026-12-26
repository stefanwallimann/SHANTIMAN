import { describe, it, expect } from 'vitest';
import { DataSource } from 'typeorm';
import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';

import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { StudioRolesService } from './studio-roles.service.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';

const DB = 'shantiman_permissions_it';
const enabled = process.env.SHANTIMAN_ASSIGNMENT_PG_TEST === '1';

function createTestDataSource(): DataSource {
  const env = parse(readFileSync('/app/.env'));

  return new DataSource({
    type: 'postgres',
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: DB,
    synchronize: false,
    logging: false,
    entities: [Role, Permission, TenantUserRole],
  });
}

async function assertSafeDatabase(ds: DataSource): Promise<void> {
  const result = await ds.query(
    'SELECT current_database() AS name',
  );

  if (result[0]?.name !== DB) {
    throw new Error('UNSAFE DATABASE TARGET');
  }
}

describe.skipIf(!enabled)(
  'Studio role assignment PostgreSQL integration',
  () => {
    it('assigns, resolves and revokes studio role', async () => {
      const ds = createTestDataSource();

      const tenantId = '61111111-1111-4111-8111-111111111111';
      const ownerId = '62222222-2222-4222-8222-222222222222';
      const staffId = '63333333-3333-4333-8333-333333333333';

      const ownerRoleId = '64444444-4444-4444-8444-444444444444';
      const staffRoleId = '65555555-5555-4555-8555-555555555555';
      const customRoleId = '66666666-6666-4666-8666-666666666666';
      const permissionId = '67777777-7777-4777-8777-777777777777';

      try {
        await ds.initialize();
        await assertSafeDatabase(ds);

        const counts = await ds.query(`
          SELECT
            (SELECT COUNT(*) FROM tenants) AS tenants,
            (SELECT COUNT(*) FROM users) AS users,
            (SELECT COUNT(*) FROM roles) AS roles,
            (SELECT COUNT(*) FROM permissions) AS permissions,
            (SELECT COUNT(*) FROM tenant_user_roles) AS assignments,
            (SELECT COUNT(*) FROM role_permissions) AS grants
        `);

        if (Object.values(counts[0]).some(v => Number(v) !== 0)) {
          throw new Error('TEST DATABASE NOT EMPTY');
        }

        await ds.transaction(async manager => {
          await manager.query(
            `INSERT INTO tenants (id, slug, name)
             VALUES ($1, 'assignment-it', 'Assignment IT')`,
            [tenantId],
          );

          await manager.query(
            `INSERT INTO users
             (id, email, "passwordHash", "firstName", "lastName")
             VALUES
             ($1, 'owner-assignment@example.invalid', 'synthetic', 'Test', 'Owner'),
             ($2, 'staff-assignment@example.invalid', 'synthetic', 'Test', 'Staff')`,
            [ownerId, staffId],
          );

          await manager.query(
            `INSERT INTO roles (id, name, tenant_id, is_system_role)
             VALUES
             ($1, 'BUSINESS_OWNER', NULL, true),
             ($2, 'STAFF_MEMBER', NULL, true),
             ($3, 'TEST_ASSIGNMENT_ROLE', $4, false)`,
            [ownerRoleId, staffRoleId, customRoleId, tenantId],
          );
        });

        await ds.transaction(async manager => {
          await manager.query(
            `INSERT INTO permissions
             (id, name, is_studio_delegable)
             VALUES ($1, 'courses.manage_studio', true)`,
            [permissionId],
          );

          await manager.query(
            `INSERT INTO role_permissions
             (role_id, permission_id)
             VALUES ($1, $2)`,
            [customRoleId, permissionId],
          );

          await manager.query(
            `INSERT INTO tenant_user_roles
             (tenant_id, user_id, role_id)
             VALUES
             ($1, $2, $3),
             ($1, $4, $5)`,
            [
              tenantId,
              ownerId,
              ownerRoleId,
              staffId,
              staffRoleId,
            ],
          );
        });

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        const resolver = new TenantRoleResolverService(
          ds.getRepository(TenantUserRole),
          ds.getRepository(Role),
          {
            findOne: async () => ({ id: tenantId, isActive: true }),
            query: async () => [],
          } as any,
        );

        await service.assignRole(
          tenantId,
          ownerId,
          staffId,
          customRoleId,
        );

        const persisted = await ds.query(
          `SELECT role_id
           FROM tenant_user_roles
           WHERE tenant_id = $1
             AND user_id = $2
             AND role_id = $3`,
          [tenantId, staffId, customRoleId],
        );

        expect(persisted).toHaveLength(1);

        const assigned = await service.getAssignedRoles(
          tenantId,
          ownerId,
          staffId,
        );

        expect(assigned.map(role => role.id))
          .toEqual([customRoleId]);

        const effective = await resolver.resolve(
          tenantId,
          staffId,
        );

        expect(effective.roles).toContain('STAFF_MEMBER');
        expect(effective.roles).toContain('TEST_ASSIGNMENT_ROLE');
        expect(effective.permissions)
          .toContain('courses.manage_studio');

        await service.revokeRole(
          tenantId,
          ownerId,
          staffId,
          customRoleId,
        );

        const removed = await ds.query(
          `SELECT role_id
           FROM tenant_user_roles
           WHERE tenant_id = $1
             AND user_id = $2
             AND role_id = $3`,
          [tenantId, staffId, customRoleId],
        );

        expect(removed).toHaveLength(0);

        const remaining = await ds.query(
          `SELECT role_id
           FROM tenant_user_roles
           WHERE tenant_id = $1
             AND user_id = $2`,
          [tenantId, staffId],
        );

        expect(remaining.map((row: { role_id: string }) => row.role_id))
          .toEqual([staffRoleId]);

        const afterRevoke = await resolver.resolve(
          tenantId,
          staffId,
        );

        expect(afterRevoke.roles).toContain('STAFF_MEMBER');
        expect(afterRevoke.roles)
          .not.toContain('TEST_ASSIGNMENT_ROLE');
        expect(afterRevoke.permissions)
          .not.toContain('courses.manage_studio');

      } finally {
        if (ds.isInitialized) {
          try {
            await assertSafeDatabase(ds);

            await ds.transaction(async manager => {
              await manager.query(
                'DELETE FROM role_permissions WHERE role_id = $1',
                [customRoleId],
              );

              await manager.query(
                `DELETE FROM tenant_user_roles
                 WHERE tenant_id = $1
                   AND user_id IN ($2, $3)`,
                [tenantId, ownerId, staffId],
              );

              await manager.query(
                'DELETE FROM roles WHERE id IN ($1, $2, $3)',
                [customRoleId, staffRoleId, ownerRoleId],
              );

              await manager.query(
                'DELETE FROM permissions WHERE id = $1',
                [permissionId],
              );

              await manager.query(
                'DELETE FROM users WHERE id IN ($1, $2)',
                [ownerId, staffId],
              );

              await manager.query(
                'DELETE FROM tenants WHERE id = $1',
                [tenantId],
              );
            });
          } finally {
            await ds.destroy();
          }
        }
      }
    });
  },
);
