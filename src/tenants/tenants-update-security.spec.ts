import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { NotFoundException } from '@nestjs/common';

import { TenantsService } from './tenants.service.js';
import { TenantsController } from './tenants.controller.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator.js';

describe('Tenant Update Security', () => {
  let repo: any;
  let service: TenantsService;

  beforeEach(() => {
    repo = {
      findOne: vi.fn(),
      save: vi.fn(),
    };

    service = new TenantsService(
      repo,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it('requires security guards', () => {
    const handler = TenantsController.prototype.update;

    expect(
      Reflect.getMetadata(GUARDS_METADATA, handler),
    ).toEqual([
      JwtAuthGuard,
      RolesGuard,
      PermissionsGuard,
    ]);
  });

  it('requires SUPER_ADMIN', () => {
    const reflector = new Reflector();

    expect(reflector.getAllAndOverride(
      ROLES_KEY,
      [
        TenantsController.prototype.update,
        TenantsController,
      ],
    )).toEqual(['SUPER_ADMIN']);
  });

  it('requires settings.manage', () => {
    const reflector = new Reflector();

    expect(reflector.getAllAndOverride(
      PERMISSIONS_KEY,
      [
        TenantsController.prototype.update,
        TenantsController,
      ],
    )).toEqual(['settings.manage']);
  });

  it('updates permitted fields', async () => {
    repo.findOne.mockResolvedValue({
      id: 'tenant-1',
      name: 'Old',
      slug: 'original',
      isActive: true,
    });

    repo.save.mockImplementation(async (value: any) => value);

    const result = await service.update(
      'tenant-1',
      { name: 'New Studio' },
    );

    expect(result.name).toBe('New Studio');
    expect(result.slug).toBe('original');
    expect(result.isActive).toBe(true);
  });

  it('does not update protected fields', async () => {
    repo.findOne.mockResolvedValue({
      id: 'tenant-1',
      name: 'Studio',
      slug: 'original',
      isActive: true,
    });

    repo.save.mockImplementation(async (value: any) => value);

    const result = await service.update(
      'tenant-1',
      {
        name: 'Updated',
        slug: 'hacked',
        isActive: false,
      } as any,
    );

    expect(result.slug).toBe('original');
    expect(result.isActive).toBe(true);
  });

  it('rejects unknown tenants', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(
      service.update('missing', { name: 'Test' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(repo.save).not.toHaveBeenCalled();
  });
});
