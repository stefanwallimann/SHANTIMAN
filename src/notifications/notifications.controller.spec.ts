import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, vi } from 'vitest';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

const rolesOf = (method: keyof NotificationsController) =>
  Reflect.getMetadata(ROLES_KEY, NotificationsController.prototype[method]);

describe('Notifications access', () => {
  it('requires a studio session', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, NotificationsController))
      .toEqual([JwtAuthGuard, TenantContextGuard, RolesGuard]);
  });

  it.each([
    'stats', 'recent', 'pending', 'failed', 'byType', 'processNotifications',
  ] as const)('limits the studio-wide %s to owners', method => {
    expect(rolesOf(method)).toEqual(['BUSINESS_OWNER']);
  });

  it.each(['mine', 'unreadCount', 'readAll', 'read'] as const)(
    'opens %s to every studio user', method => {
      expect(rolesOf(method)).toBeUndefined();
    },
  );

  it('marks only own notifications as read', async () => {
    const repository = { findOne: vi.fn().mockResolvedValue(null), save: vi.fn() };
    const controller = new NotificationsController(
      new NotificationsService(repository as any),
    );

    await expect(controller.read('id', 'tenant', 'user'))
      .rejects.toThrow(NotFoundException);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 'id', tenantId: 'tenant', userId: 'user' },
    });
    expect(repository.save).not.toHaveBeenCalled();
  });
});
