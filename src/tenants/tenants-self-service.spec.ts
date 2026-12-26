import { NotFoundException, ValidationPipe } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, vi } from 'vitest';

import { PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UpdateTenantSelfServiceDto } from './dto/update-tenant-self-service.dto.js';
import { TenantsController } from './tenants.controller.js';
import { TenantsService } from './tenants.service.js';

describe('self-service switch', () => {
  const handler = TenantsController.prototype.updateSelfService;

  it('is limited to SUPER_ADMIN', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handler))
      .toEqual([JwtAuthGuard, RolesGuard, PermissionsGuard]);
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['SUPER_ADMIN']);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, handler))
      .toEqual(['settings.manage']);
  });

  it.each([{}, { enabled: 'false' }, { enabled: null }])(
    'rejects %j', async body => {
      const pipe = new ValidationPipe({ transform: true });
      await expect(pipe.transform(body, {
        type: 'body', metatype: UpdateTenantSelfServiceDto,
      })).rejects.toThrow();
    },
  );

  function setup(exists: boolean) {
    const upsert = vi.fn();
    const service = new TenantsService(
      { existsBy: vi.fn().mockResolvedValue(exists) } as any,
      { upsert } as any, {} as any, {} as any, {} as any,
    );
    return { service, upsert };
  }

  it('stores the setting, also when the studio has no settings yet', async () => {
    const { service, upsert } = setup(true);
    await expect(service.updateSelfService('t', false))
      .resolves.toEqual({ enabled: false });
    expect(upsert).toHaveBeenCalledWith(
      { tenantId: 't', publicRegistration: false }, ['tenantId'],
    );
  });

  it('rejects an unknown studio', async () => {
    const { service, upsert } = setup(false);
    await expect(service.updateSelfService('t', false))
      .rejects.toBeInstanceOf(NotFoundException);
    expect(upsert).not.toHaveBeenCalled();
  });
});
