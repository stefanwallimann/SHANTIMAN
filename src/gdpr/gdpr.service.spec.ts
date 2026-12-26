import { vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GdprService } from './gdpr.service.js';
import { User } from '../users/entities/user.entity.js';
import { Membership } from '../memberships/entities/membership.entity.js';
import { Notification } from '../notifications/entities/notification.entity.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { UsersService } from '../users/users.service.js';
import { AuditService } from '../audit/audit.service.js';

describe('GdprService after legacy course detachment', () => {
  const userId = 'test-user';
  const profile = { id: userId, email: 'test@example.invalid', passwordHash: 'secret-hash' };
  const memberships = [{ id: 'membership-1', userId }];
  const notifications = [{ id: 'notification-1', userId }];
  const auditLogs = [{ id: 'audit-1', userId }];

  async function fixture() {
    const usersRepository = { findOne: vi.fn().mockResolvedValue(profile) };
    const membershipsRepository = { find: vi.fn().mockResolvedValue(memberships) };
    const notificationsRepository = { find: vi.fn().mockResolvedValue(notifications) };
    const auditLogsRepository = { find: vi.fn().mockResolvedValue(auditLogs) };
    const usersService = {
      softDelete: vi.fn().mockResolvedValue(null),
      findDetails: vi.fn().mockResolvedValue({ userId, city: 'Altdorf' }),
    };
    const auditService = { log: vi.fn().mockResolvedValue(null) };
    const module = await Test.createTestingModule({
      providers: [
        GdprService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
        { provide: getRepositoryToken(Membership), useValue: membershipsRepository },
        { provide: getRepositoryToken(Notification), useValue: notificationsRepository },
        { provide: getRepositoryToken(AuditLog), useValue: auditLogsRepository },
        { provide: UsersService, useValue: usersService },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();
    return {
      service: module.get(GdprService), usersRepository, membershipsRepository,
      notificationsRepository, auditLogsRepository, usersService, auditService,
    };
  }

  it('exports independent data without bookings, attendances or password hash', async () => {
    const f = await fixture();
    const result = await f.service.exportUserData(userId);
    expect(result.profile).toEqual({ id: userId, email: 'test@example.invalid' });
    expect(result.details).toEqual({ userId, city: 'Altdorf' });
    expect(result.memberships).toEqual(memberships);
    expect(result.notifications).toEqual(notifications);
    expect(result.auditLogs).toEqual(auditLogs);
    expect(result).not.toHaveProperty('bookings');
    expect(result).not.toHaveProperty('attendances');
    expect(f.usersRepository.findOne).toHaveBeenCalledWith({ where: { id: userId } });
    expect(f.membershipsRepository.find).toHaveBeenCalledWith({ where: { userId } });
    expect(f.notificationsRepository.find).toHaveBeenCalledWith({ where: { userId } });
    expect(f.auditLogsRepository.find).toHaveBeenCalledWith({ where: { userId } });
  });

  it('keeps account soft deletion and audit logging intact', async () => {
    const f = await fixture();
    await expect(f.service.deleteMyAccount(userId)).resolves.toEqual({ success: true });
    expect(f.usersService.softDelete).toHaveBeenCalledWith(userId);
    expect(f.auditService.log).toHaveBeenCalledWith({
      action: 'USER_REQUESTED_DELETION', userId,
      resourceType: 'User', resourceId: userId,
    });
  });
});
