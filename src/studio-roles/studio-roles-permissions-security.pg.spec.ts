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

const FIXTURE = {
  tenantId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  ownerRoleId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  studioRoleId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  delegablePermissionId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  forbiddenPermissionId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
  rollbackPermissionId: '56565656-5656-4565-8565-565656565656',
  tenantBId: '12121212-1212-4212-8212-121212121212',
  userBId: '23232323-2323-4232-8232-232323232323',
  studioRoleBId: '34343434-3434-4434-8434-343434343434',
} as const;

function createIsolatedDataSource(): DataSource {
  const env = parse(readFileSync('/app/.env'));

  return new DataSource({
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
}

async function setupFixture(ds: DataSource): Promise<void> {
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
      (SELECT COUNT(*) FROM permissions) AS permissions,
      (SELECT COUNT(*) FROM tenant_user_roles) AS assignments,
      (SELECT COUNT(*) FROM role_permissions) AS role_permissions
  `);

  if (
    Object.values(counts[0]).some(
      (value) => Number(value) !== 0,
    )
  ) {
    throw new Error('TEST DATABASE NOT EMPTY');
  }

  await ds.transaction(async (manager) => {
    await manager.query(
      `INSERT INTO tenants (id, slug, name)
       VALUES ($1, 'permission-security-it', 'Permission Security IT')`,
      [FIXTURE.tenantId],
    );

    await manager.query(
      `INSERT INTO users
       (id, email, "passwordHash", "firstName", "lastName")
       VALUES ($1, 'permission-security@example.invalid',
               'synthetic', 'Test', 'Owner')`,
      [FIXTURE.userId],
    );

    await manager.query(
      `INSERT INTO roles
       (id, name, tenant_id, is_system_role)
       VALUES
       ($1, 'BUSINESS_OWNER', NULL, true),
       ($2, 'SECURITY_TEST_ROLE', $3, false)`,
      [
        FIXTURE.ownerRoleId,
        FIXTURE.studioRoleId,
        FIXTURE.tenantId,
      ],
    );

    await manager.query(
      `INSERT INTO permissions
       (id, name, is_studio_delegable)
       VALUES
       ($1, 'courses.manage_studio', true),
       ($2, 'security.forbidden_test', false),
       ($3, 'security.rollback_test', true)`,
      [
        FIXTURE.delegablePermissionId,
        FIXTURE.forbiddenPermissionId,
        FIXTURE.rollbackPermissionId,
      ],
    );

    await manager.query(
      `INSERT INTO tenant_user_roles
       (tenant_id, user_id, role_id)
       VALUES ($1, $2, $3)`,
      [
        FIXTURE.tenantId,
        FIXTURE.userId,
        FIXTURE.ownerRoleId,
      ],
    );

    await manager.query(
      `INSERT INTO tenants (id, slug, name)
       VALUES ($1, 'permission-security-it-b', 'Permission Security IT B')`,
      [FIXTURE.tenantBId],
    );

    await manager.query(
      `INSERT INTO users
       (id, email, "passwordHash", "firstName", "lastName")
       VALUES ($1, 'permission-security-b@example.invalid',
               'synthetic', 'Test', 'Owner B')`,
      [FIXTURE.userBId],
    );

    await manager.query(
      `INSERT INTO roles
       (id, name, tenant_id, is_system_role)
       VALUES ($1, 'SECURITY_TEST_ROLE_B', $2, false)`,
      [FIXTURE.studioRoleBId, FIXTURE.tenantBId],
    );

    await manager.query(
      `INSERT INTO tenant_user_roles
       (tenant_id, user_id, role_id)
       VALUES ($1, $2, $3)`,
      [
        FIXTURE.tenantBId,
        FIXTURE.userBId,
        FIXTURE.ownerRoleId,
      ],
    );
  });
}

async function cleanupFixture(ds: DataSource): Promise<void> {
  const identity = await ds.query(
    'SELECT current_database() AS name',
  );

  if (identity[0]?.name !== EXPECTED_DB) {
    throw new Error('UNSAFE DATABASE TARGET');
  }

  await ds.transaction(async (manager) => {
    await manager.query(
      'DELETE FROM role_permissions WHERE role_id IN ($1, $2)',
      [FIXTURE.studioRoleId, FIXTURE.studioRoleBId],
    );

    await manager.query(
      `DELETE FROM tenant_user_roles
       WHERE tenant_id IN ($1, $2)`,
      [FIXTURE.tenantId, FIXTURE.tenantBId],
    );

    await manager.query(
      'DELETE FROM roles WHERE id IN ($1, $2, $3)',
      [
        FIXTURE.studioRoleId,
        FIXTURE.studioRoleBId,
        FIXTURE.ownerRoleId,
      ],
    );

    await manager.query(
      'DELETE FROM permissions WHERE id IN ($1, $2, $3)',
      [
        FIXTURE.delegablePermissionId,
        FIXTURE.forbiddenPermissionId,
        FIXTURE.rollbackPermissionId,
      ],
    );

    await manager.query(
      'DELETE FROM users WHERE id IN ($1, $2)',
      [FIXTURE.userId, FIXTURE.userBId],
    );

    await manager.query(
      'DELETE FROM tenants WHERE id IN ($1, $2)',
      [FIXTURE.tenantId, FIXTURE.tenantBId],
    );
  });
}

async function installRollbackTrigger(ds: DataSource): Promise<void> {
  const identity = await ds.query(
    'SELECT current_database() AS name',
  );

  if (identity[0]?.name !== EXPECTED_DB) {
    throw new Error('UNSAFE DATABASE TARGET');
  }

  await ds.transaction(async (manager) => {
    await manager.query(`
      CREATE FUNCTION shantiman_permission_rollback_guard()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      BEGIN
        IF NEW.permission_id =
          '${FIXTURE.rollbackPermissionId}'::uuid
        THEN
          RAISE EXCEPTION 'SHANTIMAN_TEST_ROLLBACK';
        END IF;

        RETURN NEW;
      END;
      $$;
    `);

    await manager.query(`
      CREATE TRIGGER shantiman_permission_rollback_insert
      BEFORE INSERT ON role_permissions
      FOR EACH ROW
      EXECUTE FUNCTION shantiman_permission_rollback_guard();
    `);
  });
}

async function removeRollbackTrigger(ds: DataSource): Promise<void> {
  const identity = await ds.query(
    'SELECT current_database() AS name',
  );

  if (identity[0]?.name !== EXPECTED_DB) {
    throw new Error('UNSAFE DATABASE TARGET');
  }

  await ds.transaction(async (manager) => {
    await manager.query(`
      DROP TRIGGER IF EXISTS
      shantiman_permission_rollback_insert
      ON role_permissions;
    `);

    await manager.query(`
      DROP FUNCTION IF EXISTS
      shantiman_permission_rollback_guard();
    `);
  });
}

describe.skipIf(!enabled)(
  'StudioRoles PostgreSQL permission security',
  () => {
    it('connects only to isolated permission database', async () => {
      const ds = createIsolatedDataSource();

      try {
        await ds.initialize();

        const result = await ds.query(
          'SELECT current_database() AS name',
        );

        expect(result[0]?.name).toBe(EXPECTED_DB);
      } finally {
        if (ds.isInitialized) {
          await ds.destroy();
        }
      }
    });
    it('rejects non-delegable permission without persistence', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await expect(
          service.setPermissions(
            FIXTURE.tenantId,
            FIXTURE.userId,
            FIXTURE.studioRoleId,
            [FIXTURE.forbiddenPermissionId],
          ),
        ).rejects.toThrow('Permission is not studio delegable');

        const persisted = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(Number(persisted[0].count)).toBe(0);

      } finally {
        if (ds.isInitialized) {
          try {
            if (fixtureCreated) {
              await cleanupFixture(ds);
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

    it('removes existing permissions with empty list', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await service.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [FIXTURE.delegablePermissionId],
        );

        const before = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(Number(before[0].count)).toBe(1);

        const result = await service.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [],
        );

        expect(result).toEqual([]);

        const after = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(Number(after[0].count)).toBe(0);

      } finally {
        if (ds.isInitialized) {
          try {
            if (fixtureCreated) {
              await cleanupFixture(ds);
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

    it('rejects foreign tenant role without persistence', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;

      const foreignTenantId =
        '99999999-9999-4999-8999-999999999999';

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await expect(
          service.setPermissions(
            foreignTenantId,
            FIXTURE.userId,
            FIXTURE.studioRoleId,
            [FIXTURE.delegablePermissionId],
          ),
        ).rejects.toThrow();

        const persisted = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(Number(persisted[0].count)).toBe(0);

      } finally {
        if (ds.isInitialized) {
          try {
            if (fixtureCreated) {
              await cleanupFixture(ds);
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

    it('rejects permission changes to system roles', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await expect(
          service.setPermissions(
            FIXTURE.tenantId,
            FIXTURE.userId,
            FIXTURE.ownerRoleId,
            [FIXTURE.delegablePermissionId],
          ),
        ).rejects.toThrow('Studio role not found');

        const persisted = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.ownerRoleId],
        );

        expect(Number(persisted[0].count)).toBe(0);

      } finally {
        if (ds.isInitialized) {
          try {
            if (fixtureCreated) {
              await cleanupFixture(ds);
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

    it('blocks owner A from changing studio B permissions', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await expect(
          service.setPermissions(
            FIXTURE.tenantId,
            FIXTURE.userId,
            FIXTURE.studioRoleBId,
            [FIXTURE.delegablePermissionId],
          ),
        ).rejects.toThrow('Studio role not found');

        const persisted = await ds.query(
          `SELECT COUNT(*) AS count
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleBId],
        );

        expect(Number(persisted[0].count)).toBe(0);

      } finally {
        if (ds.isInitialized) {
          try {
            if (fixtureCreated) {
              await cleanupFixture(ds);
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

    it('rolls back permission replacement after PostgreSQL failure', async () => {
      const ds = createIsolatedDataSource();
      let fixtureCreated = false;
      let triggerInstalled = false;

      try {
        await ds.initialize();

        await setupFixture(ds);
        fixtureCreated = true;

        const service = new StudioRolesService(
          ds.getRepository(Role),
          ds.getRepository(TenantUserRole),
          ds.getRepository(Permission),
          ds,
        );

        await service.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [FIXTURE.delegablePermissionId],
        );

        await installRollbackTrigger(ds);
        triggerInstalled = true;

        await expect(
          service.setPermissions(
            FIXTURE.tenantId,
            FIXTURE.userId,
            FIXTURE.studioRoleId,
            [FIXTURE.rollbackPermissionId],
          ),
        ).rejects.toThrow('SHANTIMAN_TEST_ROLLBACK');

        const persisted = await ds.query(
          `SELECT permission_id
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(persisted.map((row: any) => row.permission_id))
          .toEqual([FIXTURE.delegablePermissionId]);

      } finally {
        if (ds.isInitialized) {
          try {
            try {
              if (triggerInstalled) {
                await removeRollbackTrigger(ds);
              }
            } finally {
              if (fixtureCreated) {
                await cleanupFixture(ds);
              }
            }
          } finally {
            await ds.destroy();
          }
        }
      }
    });

  },
);
