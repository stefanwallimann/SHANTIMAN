import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { NoPlatformAdminGuard } from './studios.controller.js';
import { StudiosService } from './studios.service.js';

function setup(results: unknown[][], roles: string[] = []) {
  const query = vi.fn();
  for (const result of results) query.mockResolvedValueOnce(result);
  const enrollment = {
    id: 'e', courseId: 'c', status: 'PENDING', requestedAt: new Date(0),
    decisionReason: null, decidedByUserId: 'internal', tenantId: 's',
  };
  const enrollments = {
    requestEnrollment: vi.fn().mockResolvedValue(enrollment),
    withdrawEnrollment: vi.fn().mockResolvedValue(enrollment),
    assertEnrollmentBelongsToCourse: vi.fn(),
  };
  const service = new StudiosService(
    { query } as any,
    { resolve: vi.fn().mockResolvedValue({ roles, permissions: [] }) } as any,
    enrollments as any,
  );
  return { service, query, enrollments };
}

describe('StudiosService', () => {
  it('searches active studios with the trimmed text', async () => {
    const { service, query } = setup([[], []]);
    await service.search('u', ' Zug ');
    expect(query.mock.calls[0][0]).toContain('t.is_active');
    expect(query.mock.calls[0][1]).toEqual(['u', 'Zug']);
    await service.search('u');
    expect(query.mock.calls[1][1]).toEqual(['u', '']);
  });

  it.each([
    [[], false, true],
    [['MEMBER'], true, true],
    [['BUSINESS_OWNER', 'MEMBER'], true, true],
    [['STAFF_MEMBER'], true, false],
  ])('roles %j: member %s, may request %s', async (roles, isMember, canRequest) => {
    const { service, query } = setup([[{ id: 's' }], []], roles);
    await expect(service.findOne('s', 'u'))
      .resolves.toEqual({ id: 's', isMember, canRequest, courses: [] });
    expect(query.mock.calls[1][0]).toContain("c.status = 'PUBLISHED'");
    expect(query.mock.calls[1][1]).toEqual(['s', 'u']);
  });

  it('hides inactive studios and unavailable courses', async () => {
    await expect(setup([[]]).service.findOne('s', 'u'))
      .rejects.toThrow(NotFoundException);
    await expect(setup([[]]).service.findCourse('s', 'c', 'u'))
      .rejects.toThrow(NotFoundException);
  });

  it('requests and withdraws only in active studios', async () => {
    const { service, enrollments } = setup([[], []]);
    await expect(service.requestEnrollment('s', 'c', 'u'))
      .rejects.toThrow('Studio not available');
    await expect(service.withdrawEnrollment('s', 'c', 'e', 'u'))
      .rejects.toThrow('Studio not available');
    expect(enrollments.requestEnrollment).not.toHaveBeenCalled();
    expect(enrollments.withdrawEnrollment).not.toHaveBeenCalled();
  });

  it('returns the own enrollment without internal fields', async () => {
    const { service, enrollments } = setup([[{}], [{}]]);
    const result = await service.requestEnrollment('s', 'c', 'u');
    expect(enrollments.requestEnrollment).toHaveBeenCalledWith('s', 'c', 'u');
    expect(Object.keys(result)).toEqual(
      ['id', 'courseId', 'status', 'requestedAt', 'decisionReason'],
    );
    await service.withdrawEnrollment('s', 'c', 'e', 'u');
    expect(enrollments.assertEnrollmentBelongsToCourse)
      .toHaveBeenCalledWith('s', 'c', 'e');
    expect(enrollments.withdrawEnrollment).toHaveBeenCalledWith('s', 'e', 'u');
  });
});

describe('NoPlatformAdminGuard', () => {
  const allows = (roles: string[]) => new NoPlatformAdminGuard().canActivate({
    switchToHttp: () => ({ getRequest: () => ({ user: { roles } }) }),
  } as any);

  it('keeps SUPER_ADMIN out and lets accounts without a studio in', () => {
    expect(() => allows(['SUPER_ADMIN'])).toThrow(ForbiddenException);
    expect(allows([])).toBe(true);
  });
});
