import {
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import {
  GUARDS_METADATA,
} from '@nestjs/common/constants';

import {
  ExecutionContext,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import {
  TenantsController,
} from './tenants.controller.js';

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

describe('TenantsController Security', () => {
  const reflector = new Reflector();

  const handler =
    TenantsController.prototype.create;

  const controller = TenantsController;

  function context(user: object): ExecutionContext {
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  function authorized(user: object): boolean {
    const ctx = context(user);

    return (
      new RolesGuard(reflector).canActivate(ctx) &&
      new PermissionsGuard(reflector).canActivate(ctx)
    );
  }

  it('requires JWT, roles and permissions guards', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      handler,
    );

    expect(guards).toEqual([
      JwtAuthGuard,
      RolesGuard,
      PermissionsGuard,
    ]);
  });

  it('requires SUPER_ADMIN role', () => {
    expect(
      reflector.getAllAndOverride(
        ROLES_KEY,
        [handler, controller],
      ),
    ).toEqual(['SUPER_ADMIN']);
  });

  it('requires settings.manage permission', () => {
    expect(
      reflector.getAllAndOverride(
        PERMISSIONS_KEY,
        [handler, controller],
      ),
    ).toEqual(['settings.manage']);
  });

  it('allows SUPER_ADMIN with permission', () => {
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

  it('rejects ADMIN', () => {
    expect(authorized({
      roles: ['STAFF_MEMBER'],
      permissions: ['settings.manage'],
    })).toBe(false);
  });

  it('rejects SUPER_ADMIN without permission', () => {
    expect(authorized({
      roles: ['SUPER_ADMIN'],
      permissions: [],
    })).toBe(false);
  });

  it('rejects missing user roles', () => {
    expect(authorized({
      permissions: ['settings.manage'],
    })).toBe(false);
  });
});
