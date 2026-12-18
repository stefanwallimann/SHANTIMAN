import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { TenantsController } from './tenants.controller.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { PermissionsGuard } from '../auth/guards/permissions.guard.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator.js';
import { UnauthorizedException } from '@nestjs/common';

describe('Invitation controller security', () => {
  const handler = TenantsController.prototype.createInvitation;
  it('uses all three guards', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, handler))
      .toEqual([JwtAuthGuard, RolesGuard, PermissionsGuard]);
  });
  it('requires SUPER_ADMIN', () => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['SUPER_ADMIN']);
  });
  it('requires settings.manage', () => {
    expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual(['settings.manage']);
  });
  it('returns only non-secret invitation fields', async () => {
    const create = vi.fn().mockResolvedValue({
      tenantId: 'tenant-1', invitationId:'invite-1', deliveryToken:'never-return-me',
    });
    const controller = new TenantsController({} as any, {create} as any);
    const result = await controller.createInvitation(
      {studioName:'Studio', ownerEmail:'owner@example.invalid'},
      {user:{userId:'admin-1'}},
    );
    expect(create).toHaveBeenCalledWith(expect.any(Object),'admin-1');
    expect(result).toEqual({
      tenantId:'tenant-1',invitationId:'invite-1',onboardingStatus:'INVITED',
      isActive:false,deliveryStatus:'PENDING',
    });
    expect(JSON.stringify(result)).not.toContain('never-return-me');
  });
  it('rejects a missing authenticated identity', async () => {
    const create = vi.fn();
    const controller = new TenantsController({} as any,{create} as any);
    await expect(controller.createInvitation(
      {studioName:'Studio',ownerEmail:'owner@example.invalid'}, {},
    )).rejects.toBeInstanceOf(UnauthorizedException);
    expect(create).not.toHaveBeenCalled();
  });
});
