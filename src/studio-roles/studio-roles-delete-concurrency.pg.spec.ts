import {
  describe,
  expect,
  it,
} from 'vitest';

import { Client } from 'pg';
import { randomUUID } from 'node:crypto';

const enabled =
  process.env.SHANTIMAN_CONCURRENCY_TEST === '1';

const url =
  process.env.SHANTIMAN_CONCURRENCY_DATABASE_URL;

const databaseName =
  'shantiman_roles_concurrency_test';

const newClient = () => {
  const config = url
    ? { connectionString: url }
    : {
        host: process.env.PGHOST,
        port: Number(process.env.PGPORT ?? 5432),
        user: process.env.PGUSER,
        password: process.env.PGPASSWORD,
        database: process.env.PGDATABASE,
      };

  if (
    !url &&
    (
      !config.host ||
      !config.user ||
      !config.password ||
      !config.database
    )
  ) {
    throw new Error(
      'PostgreSQL connection configuration missing',
    );
  }

  return new Client({
    ...config,
    connectionTimeoutMillis: 3000,
    query_timeout: 5000,
  });
};

async function verifyDatabase(
  client: Client,
): Promise<void> {
  const db = await client.query(
    'SELECT current_database() AS name',
  );

  if (db.rows[0]?.name !== databaseName) {
    throw new Error('Unsafe database target');
  }

  const fk = await client.query(`
    SELECT conname, confdeltype
    FROM pg_constraint
    WHERE conname IN (
      'fk_tenant_user_roles_role',
      'FK_13380e7efec83468d73fc37938e'
    )
  `);

  if (
    fk.rowCount !== 2 ||
    !fk.rows.every(
      (row) => row.confdeltype === 'r',
    )
  ) {
    throw new Error('RESTRICT constraints missing');
  }
}

async function rollback(client: Client): Promise<void> {
  await client.query('ROLLBACK');
}

async function prepareTransaction(
  client: Client,
): Promise<void> {
  await client.query('BEGIN');
  await client.query(
    "SET LOCAL lock_timeout = '2s'",
  );
  await client.query(
    "SET LOCAL statement_timeout = '4s'",
  );
}

describe.skipIf(!enabled)(
  'Studio role PostgreSQL concurrency',
  () => {
    async function runScenario(
      assignmentFirst: boolean,
    ): Promise<void> {
      const setup = newClient();
      const a = newClient();
      const b = newClient();

      const roleId = randomUUID();
      const userId = randomUUID();
      const tenantId = randomUUID();

      let setupConnected = false;
      let aConnected = false;
      let bConnected = false;
      let fixtureCreated = false;

      try {
        await setup.connect();
        setupConnected = true;

        await verifyDatabase(setup);

        const baseline = await setup.query(`
          SELECT
            (SELECT COUNT(*) FROM roles)::int AS roles,
            (SELECT COUNT(*) FROM user_roles)::int AS assignments,
            (SELECT COUNT(*) FROM tenant_user_roles)::int AS tenant_assignments
        `);

        expect(baseline.rows[0]).toEqual({
          roles: 0,
          assignments: 0,
          tenant_assignments: 0,
        });

        await setup.query(
          `INSERT INTO roles
           (id, name, tenant_id, is_system_role)
           VALUES ($1, $2, NULL, false)`,
          [
            roleId,
            'F2_CONCURRENCY_' + roleId,
          ],
        );

        fixtureCreated = true;

        await a.connect();
        aConnected = true;

        await b.connect();
        bConnected = true;

        await verifyDatabase(a);
        await verifyDatabase(b);

        await prepareTransaction(a);

        if (assignmentFirst) {
          await a.query(
            `INSERT INTO user_roles
             ("usersId", "rolesId")
             VALUES ($1, $2)`,
            [userId, roleId],
          );
        } else {
          await a.query(
            'DELETE FROM roles WHERE id = $1',
            [roleId],
          );
        }

        await prepareTransaction(b);

        let errorCode: string | undefined;

        try {
          if (assignmentFirst) {
            await b.query(
              'DELETE FROM roles WHERE id = $1',
              [roleId],
            );
          } else {
            await b.query(
              `INSERT INTO user_roles
               ("usersId", "rolesId")
               VALUES ($1, $2)`,
              [userId, roleId],
            );
          }
        } catch (error: unknown) {
          errorCode = (
            error as { code?: string }
          ).code;
        }

        expect(errorCode).toBe('55P03');

        await rollback(b);
        await rollback(a);

        const check = await setup.query(
          'SELECT COUNT(*)::int AS count FROM roles WHERE id = $1',
          [roleId],
        );

        expect(check.rows[0].count).toBe(1);

        const assignments = await setup.query(
          `SELECT COUNT(*)::int AS count
           FROM user_roles WHERE "rolesId" = $1`,
          [roleId],
        );

        expect(assignments.rows[0].count).toBe(0);
      } finally {
        const cleanupErrors: unknown[] = [];

        for (const client of [
          bConnected ? b : null,
          aConnected ? a : null,
        ]) {
          if (!client) {
            continue;
          }

          try {
            await rollback(client);
          } catch (error: unknown) {
            cleanupErrors.push(error);
          }

          try {
            await client.end();
          } catch (error: unknown) {
            cleanupErrors.push(error);
          }
        }

        if (setupConnected) {
          try {
            if (fixtureCreated) {
              await setup.query(
                'DELETE FROM user_roles WHERE "rolesId" = $1',
                [roleId],
              );

              const deleted = await setup.query(
                'DELETE FROM roles WHERE id = $1',
                [roleId],
              );

              if (deleted.rowCount !== 1) {
                throw new Error(
                  'Test role cleanup failed',
                );
              }
            }

            const finalState = await setup.query(`
              SELECT
                (SELECT COUNT(*) FROM tenants)::int AS tenants,
                (SELECT COUNT(*) FROM users)::int AS users,
                (SELECT COUNT(*) FROM roles)::int AS roles,
                (SELECT COUNT(*) FROM tenant_user_roles)::int AS tenant_assignments,
                (SELECT COUNT(*) FROM user_roles)::int AS global_assignments
            `);

            const counts = Object.values(
              finalState.rows[0] ?? {},
            );

            if (
              counts.length !== 5 ||
              counts.some((count) => count !== 0)
            ) {
              throw new Error(
                'Test database cleanup incomplete',
              );
            }
          } catch (error: unknown) {
            cleanupErrors.push(error);
          } finally {
            try {
              await setup.end();
            } catch (error: unknown) {
              cleanupErrors.push(error);
            }
          }
        }

        if (cleanupErrors.length > 0) {
          throw new AggregateError(
            cleanupErrors,
            'Concurrency test cleanup failed',
          );
        }
      }
    }

    it(
      'blocks deletion while assignment is uncommitted',
      async () => {
        await runScenario(true);
      },
      15000,
    );

    it(
      'blocks assignment while deletion is uncommitted',
      async () => {
        await runScenario(false);
      },
      15000,
    );
  },
);
