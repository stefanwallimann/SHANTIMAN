import { vi, type Mock } from 'vitest';
import { ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { TenantsService } from './tenants.service.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';

import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantUser } from './entities/tenant-user.entity.js';
import { TenantUserRole } from './entities/tenant-user-role.entity.js';

import { User } from '../users/entities/user.entity.js';
import { Role } from '../roles/entities/role.entity.js';

describe('TenantsService - Onboarding V2', () => {
  let service: TenantsService;

  let manager: {
    findOne: Mock;
    create: Mock;
    save: Mock;
  };

  let queryRunner: {
    connect: Mock;
    startTransaction: Mock;
    commitTransaction: Mock;
    rollbackTransaction: Mock;
    release: Mock;
    isTransactionActive: boolean;
    manager: typeof manager;
  };

  const dto: CreateTenantDto = {
    name: 'Test Studio',
    slug: 'test-studio',
    email: 'studio@example.com',
    adminFirstName: 'Test',
    adminLastName: 'Owner',
    adminEmail: 'owner@example.com',
    adminPassword: 'TestPassword123!',
  };

  beforeEach(() => {
    manager = {
      findOne: vi.fn().mockResolvedValue({
        id: 'role-owner',
        name: 'BUSINESS_OWNER',
      }),
      create: vi.fn((entity, data) => {
        if (entity === Tenant) {
          return { ...data, id: 'tenant-1' };
        }

        if (entity === User) {
          return { ...data, id: 'user-1' };
        }

        return { ...data };
      }),
      save: vi.fn(async entity => entity),
    };

    queryRunner = {
      connect: vi.fn().mockResolvedValue(undefined),
      startTransaction: vi.fn().mockResolvedValue(undefined),
      commitTransaction: vi.fn().mockResolvedValue(undefined),
      rollbackTransaction: vi.fn().mockResolvedValue(undefined),
      release: vi.fn().mockResolvedValue(undefined),
      isTransactionActive: true,
      manager,
    };

    const dataSource = {
      createQueryRunner: vi.fn().mockReturnValue(queryRunner),
    };

    service = new TenantsService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      dataSource as any,
    );
  });

  it('creates all five onboarding records', async () => {
    const result = await service.create(dto);

    expect(result.id).toBe('tenant-1');

    const entities = manager.create.mock.calls.map(
      call => call[0],
    );

    expect(entities).toEqual([
      Tenant,
      TenantSettings,
      User,
      TenantUser,
      TenantUserRole,
    ]);

    expect(manager.save).toHaveBeenCalledTimes(5);
    expect(queryRunner.commitTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('assigns BUSINESS_OWNER to the tenant user', async () => {
    await service.create(dto);

    expect(manager.findOne).toHaveBeenCalledWith(
      Role,
      {
        where: {
          name: 'BUSINESS_OWNER',
        },
      },
    );

    expect(manager.create).toHaveBeenCalledWith(
      TenantUserRole,
      {
        tenantId: 'tenant-1',
        userId: 'user-1',
        roleId: 'role-owner',
      },
    );
  });

  it('stores a hashed password', async () => {
    await service.create(dto);

    const userCall = manager.create.mock.calls.find(
      call => call[0] === User,
    );

    expect(userCall).toBeDefined();

    const userData = userCall![1];

    expect(userData.passwordHash).not.toBe(dto.adminPassword);

    expect(
      await bcrypt.compare(
        dto.adminPassword,
        userData.passwordHash,
      ),
    ).toBe(true);

    expect(userData.emailVerified).toBe(false);
  });

  it('rolls back when BUSINESS_OWNER is missing', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.create(dto),
    ).rejects.toThrow('BUSINESS_OWNER role not found');

    expect(manager.save).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back when a database write fails', async () => {
    manager.save.mockRejectedValueOnce(
      new Error('Database write failed'),
    );

    await expect(
      service.create(dto),
    ).rejects.toThrow('Database write failed');

    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });

  it('returns conflict for duplicate values', async () => {
    manager.save.mockRejectedValueOnce({
      code: '23505',
    });

    await expect(
      service.create(dto),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(queryRunner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalledTimes(1);
  });
});
