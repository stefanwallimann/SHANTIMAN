import { describe, it, expect, vi } from 'vitest';
import { LessonAttendanceService } from './lesson-attendance.service.js';

function setup(options: {
  roles?: string[];
  permissions?: string[];
  responsible?: string;
  assigned?: boolean;
  approved?: boolean;
  existing?: any;
} = {}) {
  const course = {
    responsibleTrainerId: options.responsible ?? 'trainer',
  };

  const attendance = {
    findOne: vi.fn().mockResolvedValue(options.existing ?? null),
    create: vi.fn((value) => value),
    save: vi.fn(async (value) => value),
  };

  const query = {
    setLock: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn().mockResolvedValue(options.existing ?? null),
  };

  const manager = {
    query: vi.fn().mockResolvedValue([]),
    getRepository: vi.fn((entity) => {
      if (entity.name === 'Lesson') return { findOne: vi.fn().mockResolvedValue({ id: 'l', status: 'SCHEDULED' }) };
      if (entity.name === 'CourseEnrollment') {
        return {
          findOne: vi.fn().mockResolvedValue(
            options.approved === false ? null : { status: 'APPROVED' },
          ),
        };
      }
      return {
        ...attendance,
        createQueryBuilder: vi.fn(() => query),
      };
    }),
  };

  const dataSource = {
    getRepository: vi.fn((entity) => {
      if (entity.name === 'Lesson') {
        return { findOne: vi.fn().mockResolvedValue({ id: 'lesson' }) };
      }
      if (entity.name === 'Course') {
        return { findOne: vi.fn().mockResolvedValue(course) };
      }
      if (entity.name === 'CourseTrainer') {
        return {
          findOne: vi.fn().mockResolvedValue(
            options.assigned ? { userId: 'other' } : null,
          ),
        };
      }
      return attendance;
    }),
    transaction: vi.fn(async (callback) => callback(manager)),
  };

  const resolver = {
    resolve: vi.fn().mockResolvedValue({
      roles: options.roles ?? ['BUSINESS_OWNER'],
      permissions: options.permissions ?? [],
    }),
  };

  const service = new LessonAttendanceService(
    dataSource as any,
    resolver as any,
  );

  return { service, attendance, manager };
}

describe('LessonAttendanceService', () => {
  it('allows BUSINESS_OWNER', async () => {
    const { service } = setup();
    await expect(
      service.assertCanRecordAttendance('t', 'c', 'l', 'owner'),
    ).resolves.toBeUndefined();
  });

  it('allows responsible STAFF_MEMBER', async () => {
    const { service } = setup({ roles: ['STAFF_MEMBER'] });
    await expect(
      service.assertCanRecordAttendance('t', 'c', 'l', 'trainer'),
    ).resolves.toBeUndefined();
  });

  it('allows a trainer assigned to the course', async () => {
    const { service } = setup({
      roles: ['STAFF_MEMBER'],
      assigned: true,
    });
    await expect(
      service.assertCanRecordAttendance('t', 'c', 'l', 'other'),
    ).resolves.toBeUndefined();
  });

  it.each([
    ['STAFF_MEMBER', true],
    ['MEMBER', false],
  ])('courses.manage_studio allows %s: %s', async (role, allowed) => {
    const { service } = setup({
      roles: [role], permissions: ['courses.manage_studio'],
    });
    const result = service.assertCanRecordAttendance('t', 'c', 'l', 'other');
    await (allowed
      ? expect(result).resolves.toBeUndefined()
      : expect(result).rejects.toThrow('not permitted'));
  });

  it('rejects unauthorized actor', async () => {
    const { service } = setup({ roles: ['MEMBER'] });
    await expect(
      service.assertCanRecordAttendance('t', 'c', 'l', 'member'),
    ).rejects.toThrow('Attendance management not permitted');
  });

  it('rejects recording attendance for completed lessons', async () => {
    const { service, manager } = setup();
    manager.getRepository = vi.fn((entity) => {
      if (entity.name === 'Lesson') return { findOne: vi.fn().mockResolvedValue({ id: 'l', status: 'COMPLETED' }) };
      return { findOne: vi.fn().mockResolvedValue(null) };
    });
    await expect(service.recordAttendance('t', 'c', 'l', 'u', 'owner', 'PRESENT')).rejects.toThrow('Attendance recording requires a scheduled lesson');
  });

  it('records attendance', async () => {
    const { service, attendance, manager } = setup();
    const result = await service.recordAttendance(
      't', 'c', 'l', 'u', 'owner', 'PRESENT',
    );
    expect(result.status).toBe('PRESENT');
    expect(result.recordedByUserId).toBe('owner');
    expect(attendance.save).toHaveBeenCalledOnce();
    expect(manager.query).toHaveBeenCalledOnce();
  });

  it('rejects duplicate attendance', async () => {
    const { service } = setup({
      existing: { status: 'PRESENT' },
    });
    await expect(
      service.recordAttendance('t', 'c', 'l', 'u', 'owner', 'ABSENT'),
    ).rejects.toThrow('Attendance already recorded');
  });

  it('requires approved enrollment', async () => {
    const { service } = setup({ approved: false });
    await expect(
      service.recordAttendance('t', 'c', 'l', 'u', 'owner', 'PRESENT'),
    ).rejects.toThrow('Approved course enrollment required');
  });

  it('corrects attendance', async () => {
    const { service } = setup({
      existing: { status: 'ABSENT' },
    });
    const result = await service.correctAttendance(
      't', 'c', 'l', 'u', 'owner', 'PRESENT',
    );
    expect(result.status).toBe('PRESENT');
    expect(result.correctedByUserId).toBe('owner');
    expect(result.correctedAt).toBeInstanceOf(Date);
  });

  it('rejects correction without record', async () => {
    const { service } = setup();
    await expect(
      service.correctAttendance('t', 'c', 'l', 'u', 'owner', 'PRESENT'),
    ).rejects.toThrow('Attendance not found');
  });

  it('rejects invalid attendance status', async () => {
    const { service } = setup();
    await expect(
      service.recordAttendance('t', 'c', 'l', 'u', 'owner', 'INVALID' as any),
    ).rejects.toThrow('Invalid attendance status');
  });
  it("lists lesson attendances with tenant isolation", async () => {
    const { service } = setup();
    const find = vi.fn().mockResolvedValue([
      { status: "PRESENT" }, { status: "ABSENT" },
    ]);
    (service as any).dataSource.getRepository = vi.fn(() => ({ find }));
    const result = await service.listLessonAttendances("t", "c", "l");
    expect(result.map(x => x.status)).toEqual(["PRESENT", "ABSENT"]);
    expect(find).toHaveBeenCalledWith({
      where: { tenantId: "t", courseId: "c", lessonId: "l" },
      order: { recordedAt: "ASC" },
    });
  });

});
