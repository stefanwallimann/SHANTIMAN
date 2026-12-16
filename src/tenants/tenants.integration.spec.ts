import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from 'vitest';

import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

import { TenantsService } from './tenants.service.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantUser } from './entities/tenant-user.entity.js';
import { TenantUserRole } from './entities/tenant-user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';

const database = process.env.SHANTIMAN_IT_DB;

describe.skipIf(!database)('Tenant Onboarding PostgreSQL Integration', () => {
  let dataSource: DataSource;
  let service: TenantsService;
  let tenantId: string;

  const slug = 'integration-studio-005i';
  const email = 'integration-owner-005i@example.invalid';

  beforeAll(async () => {
    if (
      !database ||
      !/^shantiman_onboarding_it_[0-9]{8}_[0-9]{6}$/.test(database)
    ) {
      throw new Error('Unsafe integration database name');
    }

    dotenv.config({ path: '/app/.env', quiet: true });

    dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database,
      entities: [
        Tenant,
        TenantSettings,
        TenantUser,
        TenantUserRole,
        User,
        Role,
        Permission,
      ],
      synchronize: false,
    });

    await dataSource.initialize();

    service = new TenantsService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      dataSource,
    );
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('creates all onboarding records in PostgreSQL', async () => {
    const tenant = await service.create({
      name: 'Integration Studio',
      slug,
      email: 'studio-005i@example.invalid',
      adminFirstName: 'Integration',
      adminLastName: 'Owner',
      adminEmail: email,
      adminPassword: 'IntegrationPassword123!',
    });

    tenantId = tenant.id;

    const settings = await dataSource.getRepository(
      TenantSettings,
    ).findOneBy({ tenantId });

    const user = await dataSource.getRepository(
      User,
    ).findOneBy({ email });

    expect(settings).not.toBeNull();
    expect(user).not.toBeNull();

    expect(
      await bcrypt.compare(
        'IntegrationPassword123!',
        user!.passwordHash,
      ),
    ).toBe(true);

    const membership = await dataSource.getRepository(
      TenantUser,
    ).findOneBy({
      tenantId,
      userId: user!.id,
    });

    expect(membership).not.toBeNull();

    const role = await dataSource.getRepository(
      Role,
    ).findOneBy({
      name: 'BUSINESS_OWNER',
    });

    expect(role).not.toBeNull();

    const assignment = await dataSource.getRepository(
      TenantUserRole,
    ).findOneBy({
      tenantId,
      userId: user!.id,
      roleId: role!.id,
    });

    expect(assignment).not.toBeNull();
  });

  it('rolls back when admin email already exists', async () => {
    const failedSlug = 'integration-rollback-005i';

    await expect(
      service.create({
        name: 'Rollback Studio',
        slug: failedSlug,
        adminFirstName: 'Duplicate',
        adminLastName: 'Owner',
        adminEmail: email,
        adminPassword: 'IntegrationPassword123!',
      }),
    ).rejects.toThrow();

    const tenant = await dataSource.getRepository(
      Tenant,
    ).findOneBy({
      slug: failedSlug,
    });

    expect(tenant).toBeNull();

    const settings = await dataSource
      .getRepository(TenantSettings)
      .createQueryBuilder('settings')
      .innerJoin(
        Tenant,
        'tenant',
        'tenant.id = settings.tenantId',
      )
      .where('tenant.slug = :slug', {
        slug: failedSlug,
      })
      .getCount();

    expect(settings).toBe(0);

    const users = await dataSource.getRepository(User).count({
      where: {
        email: 'duplicate-owner-005i@example.invalid',
      },
    });

    expect(users).toBe(0);
  });
});
