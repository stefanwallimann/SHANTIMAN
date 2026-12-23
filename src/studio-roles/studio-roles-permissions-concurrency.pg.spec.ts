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
  permissionAId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  permissionBId: '56565656-5656-4565-8565-565656565656',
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
    extra: {
      options:
        '-c lock_timeout=1500ms ' +
        '-c statement_timeout=5000ms ' +
        '-c idle_in_transaction_session_timeout=10000ms',
    },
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
       VALUES ($1, 'permission-concurrency-it', 'Permission Concurrency IT')`,
      [FIXTURE.tenantId],
    );

    await manager.query(
      `INSERT INTO users
       (id, email, "passwordHash", "firstName", "lastName")
       VALUES ($1, 'permission-concurrency@example.invalid',
               'synthetic', 'Test', 'Owner')`,
      [FIXTURE.userId],
    );

    await manager.query(
      `INSERT INTO roles
       (id, name, tenant_id, is_system_role)
       VALUES
       ($1, 'BUSINESS_OWNER', NULL, true),
       ($2, 'CONCURRENCY_TEST_ROLE', $3, false)`,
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
       ($2, 'security.concurrency_test', true)`,
      [
        FIXTURE.permissionAId,
        FIXTURE.permissionBId,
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
      'DELETE FROM role_permissions WHERE role_id = $1',
      [FIXTURE.studioRoleId],
    );

    await manager.query(
      `DELETE FROM tenant_user_roles
       WHERE tenant_id = $1 AND user_id = $2`,
      [FIXTURE.tenantId, FIXTURE.userId],
    );

    await manager.query(
      'DELETE FROM roles WHERE id IN ($1, $2)',
      [FIXTURE.studioRoleId, FIXTURE.ownerRoleId],
    );

    await manager.query(
      'DELETE FROM permissions WHERE id IN ($1, $2)',
      [
        FIXTURE.permissionAId,
        FIXTURE.permissionBId,
      ],
    );

    await manager.query(
      'DELETE FROM users WHERE id = $1',
      [FIXTURE.userId],
    );

    await manager.query(
      'DELETE FROM tenants WHERE id = $1',
      [FIXTURE.tenantId],
    );
  });
}

async function waitForBlockedSessions(
  ds: DataSource,
  minimum: number,
  timeoutMs = 1000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const rows = await ds.query(`
      SELECT COUNT(*)::int AS count
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND cardinality(pg_blocking_pids(pid)) > 0
    `);

    if (Number(rows[0]?.count) >= minimum) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 25));
  }

  throw new Error('BLOCKED SESSIONS NOT OBSERVED');
}

describe.skipIf(!enabled)(
  'StudioRoles PostgreSQL permission concurrency',
  () => {
    it('connects two isolated DataSources', async () => {
      const a = createIsolatedDataSource();
      const b = createIsolatedDataSource();

      try {
        await a.initialize();
        await b.initialize();

        const resultA = await a.query(
          'SELECT current_database() AS name',
        );

        const resultB = await b.query(
          'SELECT current_database() AS name',
        );

        expect(resultA[0]?.name).toBe(EXPECTED_DB);
        expect(resultB[0]?.name).toBe(EXPECTED_DB);

        const pidA = await a.query(
          'SELECT pg_backend_pid() AS pid',
        );

        const pidB = await b.query(
          'SELECT pg_backend_pid() AS pid',
        );

        expect(Number(pidA[0].pid)).toBeGreaterThan(0);
        expect(Number(pidB[0].pid)).toBeGreaterThan(0);

        for (const ds of [a, b]) {
          const settings = await ds.query(`
            SELECT
              current_setting('lock_timeout') AS lock_timeout,
              current_setting('statement_timeout') AS statement_timeout,
              current_setting('idle_in_transaction_session_timeout')
                AS idle_timeout
          `);

          expect(settings[0].lock_timeout).toBe('1500ms');
          expect(settings[0].statement_timeout).toBe('5s');
          expect(settings[0].idle_timeout).toBe('10s');
        }

      } finally {
        if (a.isInitialized) {
          await a.destroy();
        }

        if (b.isInitialized) {
          await b.destroy();
        }
      }
    });
    it('respects PostgreSQL row lock and succeeds after release', async () => {
      const a = createIsolatedDataSource();
      const b = createIsolatedDataSource();

      let fixtureCreated = false;
      let transactionStarted = false;

      let runner: ReturnType<DataSource['createQueryRunner']> | null = null;

      try {
        await a.initialize();
        await b.initialize();

        runner = a.createQueryRunner();

        await setupFixture(a);
        fixtureCreated = true;

        await runner.connect();
        await runner.startTransaction();
        transactionStarted = true;

        await runner.query(
          'SELECT id FROM roles WHERE id = $1 FOR UPDATE',
          [FIXTURE.studioRoleId],
        );

        const service = new StudioRolesService(
          b.getRepository(Role),
          b.getRepository(TenantUserRole),
          b.getRepository(Permission),
          b,
        );

        await expect(
          service.setPermissions(
            FIXTURE.tenantId,
            FIXTURE.userId,
            FIXTURE.studioRoleId,
            [FIXTURE.permissionAId],
          ),
        ).rejects.toMatchObject({
          driverError: {
            code: '55P03',
          },
        });

        await runner.rollbackTransaction();
        transactionStarted = false;

        const result = await service.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [FIXTURE.permissionAId],
        );

        expect(result.map((p) => p.id))
          .toEqual([FIXTURE.permissionAId]);

        const persisted = await b.query(
          `SELECT permission_id
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        expect(persisted.map((row: any) => row.permission_id))
          .toEqual([FIXTURE.permissionAId]);

      } finally {
        try {
          if (runner) {
            try {
              if (transactionStarted) {
                await runner.rollbackTransaction();
              }
            } finally {
              await runner.release();
            }
          }
        } finally {
          try {
            if (fixtureCreated && a.isInitialized) {
              await cleanupFixture(a);
            }
          } finally {
            try {
              if (a.isInitialized) {
                await a.destroy();
              }
            } finally {
              if (b.isInitialized) {
                await b.destroy();
              }
            }
          }
        }
      }
    });

    it('serializes two concurrent permission replacements', async () => {
      const a = createIsolatedDataSource();
      const b = createIsolatedDataSource();
      const observer = createIsolatedDataSource();

      let fixtureCreated = false;
      let runner: ReturnType<DataSource['createQueryRunner']> | null = null;
      let transactionStarted = false;

      let writes: PromiseSettledResult<unknown>[] | null = null;
      let writeA: Promise<unknown> | null = null;
      let writeB: Promise<unknown> | null = null;

      try {
        await a.initialize();
        await b.initialize();
        await observer.initialize();

        await setupFixture(a);
        fixtureCreated = true;

        runner = a.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        transactionStarted = true;

        await runner.query(
          'SELECT id FROM roles WHERE id = $1 FOR UPDATE',
          [FIXTURE.studioRoleId],
        );

        const serviceA = new StudioRolesService(
          a.getRepository(Role),
          a.getRepository(TenantUserRole),
          a.getRepository(Permission),
          a,
        );

        const serviceB = new StudioRolesService(
          b.getRepository(Role),
          b.getRepository(TenantUserRole),
          b.getRepository(Permission),
          b,
        );

        writeA = serviceA.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [FIXTURE.permissionAId],
        );

        writeB = serviceB.setPermissions(
          FIXTURE.tenantId,
          FIXTURE.userId,
          FIXTURE.studioRoleId,
          [FIXTURE.permissionBId],
        );

        try {
          await waitForBlockedSessions(observer, 2, 1000);
        } finally {
          await runner.rollbackTransaction();
          transactionStarted = false;
        }

        writes = await Promise.allSettled([writeA, writeB]);

        expect(writes.every((result) => result.status === 'fulfilled'))
          .toBe(true);

        const persisted = await observer.query(
          `SELECT permission_id
           FROM role_permissions
           WHERE role_id = $1`,
          [FIXTURE.studioRoleId],
        );

        const ids = persisted.map(
          (row: any) => row.permission_id,
        );

        expect(ids).toHaveLength(1);
        expect([
          FIXTURE.permissionAId,
          FIXTURE.permissionBId,
        ]).toContain(ids[0]);

      } finally {
        try {
          if (runner) {
            try {
              if (transactionStarted) {
                await runner.rollbackTransaction();
              }
            } finally {
              await runner.release();
            }
          }
        } finally {
          try {
            const pending = [writeA, writeB].filter(
              (value): value is Promise<unknown> => value !== null,
            );

            if (pending.length > 0 && writes === null) {
              await Promise.allSettled(pending);
            }

            if (fixtureCreated && a.isInitialized) {
              await cleanupFixture(a);
            }
          } finally {
            for (const ds of [a, b, observer]) {
              if (ds.isInitialized) {
                await ds.destroy();
              }
            }
          }
        }
      }
    });

  },
);
