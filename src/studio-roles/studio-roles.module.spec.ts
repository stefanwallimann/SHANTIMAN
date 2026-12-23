import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import 'reflect-metadata';

import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { MODULE_METADATA } from '@nestjs/common/constants';

import { StudioRolesModule }
  from './studio-roles.module.js';

import { StudioRolesService }
  from './studio-roles.service.js';

import { Role }
  from '../roles/entities/role.entity.js';

import { Permission }
  from '../permissions/entities/permission.entity.js';

import { TenantUserRole }
  from '../tenants/entities/tenant-user-role.entity.js';

describe('M3-P1 StudioRolesModule DI', () => {

  it('registers the service provider', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      StudioRolesModule,
    );

    expect(providers).toContain(
      StudioRolesService,
    );
  });

  it('exports the service', () => {
    const exports = Reflect.getMetadata(
      MODULE_METADATA.EXPORTS,
      StudioRolesModule,
    );

    expect(exports).toContain(
      StudioRolesService,
    );
  });

  it('registers the studio roles controller', () => {
    const controllers =
      Reflect.getMetadata(
        MODULE_METADATA.CONTROLLERS,
        StudioRolesModule,
      ) ?? [];

    expect(controllers).toHaveLength(1);
  });

  it('resolves service dependencies', async () => {
    const roles = {
      findOne: vi.fn(),
      find: vi.fn(),
      create: vi.fn(),
      save: vi.fn(),
    };

    const assignments = {
      findOne: vi.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        StudioRolesService,
        {
          provide: DataSource,
          useValue: { transaction: vi.fn() },
        },
        {
          provide: getRepositoryToken(Role),
          useValue: roles,
        },
        {
          provide: getRepositoryToken(Permission),
          useValue: { findOne: vi.fn(), find: vi.fn() },
        },
        {
          provide: getRepositoryToken(TenantUserRole),
          useValue: assignments,
        },
      ],
    }).compile();

    const service = module.get(
      StudioRolesService,
    );

    expect(service).toBeInstanceOf(
      StudioRolesService,
    );

    await module.close();
  });
});
