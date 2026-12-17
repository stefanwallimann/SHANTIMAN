import { ForbiddenException } from '@nestjs/common';
import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

import {
  GUARDS_METADATA,
} from '@nestjs/common/constants';

import {
  ExecutionContext,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import {
  TenantsController,
} from './tenants.controller.js';

import {
  TenantsService,
} from './tenants.service.js';

import {
  UpdateTenantStatusDto,
} from './dto/update-tenant-status.dto.js';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  RolesGuard,
} from '../auth/guards/roles.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  ROLES_KEY,
} from '../auth/decorators/roles.decorator.js';

import {
  PERMISSIONS_KEY,
} from '../auth/decorators/permissions.decorator.js';

describe('M2.1-B Tenant Status Security', () => {
  const reflector = new Reflector();

  const handler =
    TenantsController.prototype.updateStatus;

  const controller = TenantsController;

  function authorized(user: object): boolean {
    const ctx = {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;

    return (
      new RolesGuard(reflector).canActivate(ctx) &&
      new PermissionsGuard(reflector).canActivate(ctx)
    );
  }

  it('requires all three guards', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, handler),
    ).toEqual([
      JwtAuthGuard,
      RolesGuard,
      PermissionsGuard,
    ]);
  });

  it('requires SUPER_ADMIN and permission', () => {
    expect(
      reflector.getAllAndOverride(
        ROLES_KEY,
        [handler, controller],
      ),
    ).toEqual(['SUPER_ADMIN']);

    expect(
      reflector.getAllAndOverride(
        PERMISSIONS_KEY,
        [handler, controller],
      ),
    ).toEqual(['settings.manage']);
  });

  it('allows authorized SUPER_ADMIN', () => {
    expect(authorized({
      roles: ['SUPER_ADMIN'],
      permissions: ['settings.manage'],
    })).toBe(true);
  });

  it('rejects BUSINESS_OWNER', () => {
    expect(authorized({
      roles: ['BUSINESS_OWNER'],
      permissions: ['settings.manage'],
    })).toBe(false);
  });

  it('rejects missing permission', () => {
    expect(authorized({
      roles: ['SUPER_ADMIN'],
      permissions: [],
    })).toBe(false);
  });

  it('rejects invalid status values', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    });

    const metadata = {
      type: 'body' as const,
      metatype: UpdateTenantStatusDto,
      data: '',
    };

    await expect(
      pipe.transform({ isActive: 'false' }, metadata),
    ).rejects.toThrow();

    await expect(
      pipe.transform({}, metadata),
    ).rejects.toThrow();

    await expect(
      pipe.transform({ isActive: false }, metadata),
    ).resolves.toMatchObject({
      isActive: false,
    });
  });
});

describe('M2.1-B Tenant Status Service', () => {
  let repository: any;
  let service: TenantsService;

  beforeEach(() => {
    repository = {
      findOne: vi.fn(),
      save: vi.fn(),
    };

    service = new TenantsService(
      repository,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it('deactivates existing tenant', async () => {
    const tenant = {
      id: 'tenant-1',
      isActive: true,
    };

    repository.findOne.mockResolvedValue(tenant);
    repository.save.mockResolvedValue({
      ...tenant,
      isActive: false,
    });

    const result = await service.updateStatus(
      'tenant-1',
      false,
    );

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 'tenant-1' },
    });

    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tenant-1',
        isActive: false,
      }),
    );

    expect(result.isActive).toBe(false);
  });

  it('activates existing tenant', async () => {
    repository.findOne.mockResolvedValue({
      id: 'tenant-1',
      isActive: false,
      onboardingStatus: 'APPROVED',
    });

    repository.save.mockImplementation(
      async (tenant: any) => tenant,
    );

    const result = await service.updateStatus(
      'tenant-1',
      true,
    );

    expect(result.isActive).toBe(true);
  });

  for (const status of [
    'INVITED',
    'REGISTRATION_IN_PROGRESS',
    'WAITING_FOR_APPROVAL',
    'REJECTED',
  ]) {
    it(`rejects activation for ${status}`, async () => {
      repository.findOne.mockResolvedValue({
        id: 'tenant-1',
        isActive: false,
        onboardingStatus: status,
      });

      await expect(
        service.updateStatus('tenant-1', true),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(repository.save).not.toHaveBeenCalled();
    });
  }

  it('rejects unknown tenant without saving', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.updateStatus('missing', false),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repository.save).not.toHaveBeenCalled();
  });
});
