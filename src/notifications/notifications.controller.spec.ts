import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, vi } from 'vitest';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import {
  MyNotificationsController, NotificationsController,
} from './notifications.controller.js';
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

  it('opens the own notifications without a studio session', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, MyNotificationsController))
      .toEqual([JwtAuthGuard]);
  });

  it('lists the own notifications of all studios', async () => {
    const find = vi.fn().mockResolvedValue([
      { id: '1', tenantId: 'a' }, { id: '2', tenantId: 'b' },
    ]);
    const query = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([
      { id: 'a', name: 'Aare', isMember: true },
      { id: 'b', name: 'Birs', isMember: false },
    ]);
    const service = new NotificationsService(
      { find, manager: { query } } as any,
    );
    await expect(service.findMine('user', 'a')).resolves.toEqual([
      { id: '1', tenantId: 'a', studioName: 'Aare', isMember: true, isCurrentStudio: true },
      { id: '2', tenantId: 'b', studioName: 'Birs', isMember: false, isCurrentStudio: false },
    ]);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user' } }),
    );
  });

  it('marks only own notifications as read', async () => {
    const repository = {
      findOne: vi.fn().mockResolvedValue(null), save: vi.fn(),
      manager: { query: vi.fn().mockResolvedValue([]) },
    };
    const controller = new MyNotificationsController(
      new NotificationsService(repository as any),
    );

    await expect(controller.read('id', 'user'))
      .rejects.toThrow(NotFoundException);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 'id', userId: 'user' },
    });
    expect(repository.save).not.toHaveBeenCalled();
  });
});
