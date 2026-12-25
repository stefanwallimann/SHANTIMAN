import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';
import { describe, expect, it, vi } from 'vitest';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard.js';
import { LessonTrainerAttendanceController } from './lesson-trainer-attendance.controller.js';
import { LessonTrainerAttendanceService } from './lesson-trainer-attendance.service.js';

function setup(status: string | null = 'SCHEDULED', eligible = true) {
  const query = vi.fn(async (sql: string, _params: unknown[]) => {
    if (sql.includes('FROM lessons')) return status ? [{ status }] : [];
    if (sql.includes('UNION')) return eligible ? [{}] : [];
    return [];
  });
  const dataSource = {
    query,
    transaction: vi.fn(async (run: (manager: unknown) => unknown) => run({ query })),
  };
  const attendance = { assertCanRecordAttendance: vi.fn() };
  const service = new LessonTrainerAttendanceService(
    dataSource as any, attendance as any,
  );
  const writes = () => query.mock.calls
    .filter(([sql]) => /^\s*(INSERT|DELETE)/.test(sql))
    .map(([, params]) => params);
  return { service, attendance, query, writes };
}

const mark = (x: ReturnType<typeof setup>) =>
  x.service.markPresent('t', 'c', 'l', 'trainer', 'actor');
const remove = (x: ReturnType<typeof setup>) =>
  x.service.removePresence('t', 'c', 'l', 'trainer', 'actor');

describe('LessonTrainerAttendance', () => {
  it('requires a studio session', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, LessonTrainerAttendanceController),
    ).toEqual([JwtAuthGuard, TenantContextGuard]);
  });

  it.each(['SCHEDULED', 'COMPLETED'])(
    'records and removes presence of a %s lesson', async status => {
      const x = setup(status);
      await mark(x);
      await remove(x);
      expect(x.writes()).toEqual([
        ['t', 'l', 'trainer', 'actor'],
        ['t', 'l', 'trainer'],
      ]);
    },
  );

  it.each(['DRAFT', 'CANCELLED'])('rejects a %s lesson', async status => {
    const x = setup(status);
    await expect(mark(x)).rejects.toThrow('requires a scheduled or completed');
    await expect(remove(x)).rejects.toThrow('requires a scheduled or completed');
    expect(x.writes()).toEqual([]);
  });

  it('rejects a lesson of another course or studio', async () => {
    await expect(mark(setup(null))).rejects.toThrow('Lesson not found');
  });

  it('rejects people who are no trainers of the course', async () => {
    const x = setup('SCHEDULED', false);
    await expect(mark(x)).rejects.toThrow('neither course trainer nor planned');
    expect(x.writes()).toEqual([]);
  });

  it('checks the permission before every access', async () => {
    const x = setup();
    x.attendance.assertCanRecordAttendance.mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(mark(x)).rejects.toThrow(ForbiddenException);
    await expect(remove(x)).rejects.toThrow(ForbiddenException);
    await expect(x.service.list('t', 'c', 'l', 'actor'))
      .rejects.toThrow(ForbiddenException);
    expect(x.query).not.toHaveBeenCalled();
  });
});
