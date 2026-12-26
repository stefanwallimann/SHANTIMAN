import { describe, it, expect, vi } from 'vitest';
import { LessonCheckinService } from './lesson-checkin.service.js';

function setup(options: {
  enabled?: boolean;
  courseStatus?: string;
  lessonStatus?: string;
  started?: boolean;
  approved?: boolean;
  existing?: any;
} = {}) {
  const course = {
    lessonCheckinEnabled: options.enabled ?? true,
    status: options.courseStatus ?? 'PUBLISHED',
  };

  const lesson = {
    status: options.lessonStatus ?? 'SCHEDULED',
    startsAt: options.started
      ? new Date(Date.now() - 60000)
      : new Date(Date.now() + 3600000),
  };

  const checkins = {
    findOne: vi.fn().mockResolvedValue(options.existing ?? null),
    create: vi.fn((value) => value),
    save: vi.fn(async (value) => value),
  };

  const manager = {
    query: vi.fn().mockResolvedValue([]),
    getRepository: vi.fn((entity) => {
      if (entity.name === 'Course') {
        return { findOne: vi.fn().mockResolvedValue(course) };
      }
      if (entity.name === 'Lesson') {
        return { findOne: vi.fn().mockResolvedValue(lesson) };
      }
      if (entity.name === 'CourseEnrollment') {
        return {
          findOne: vi.fn().mockResolvedValue(
            options.approved === false ? null : { status: 'APPROVED' },
          ),
        };
      }
      return checkins;
    }),
  };

  const dataSource = {
    transaction: vi.fn(async (callback) => callback(manager)),
  };

  return {
    service: new LessonCheckinService(dataSource as any),
    checkins,
    manager,
  };
}

describe('LessonCheckinService', () => {
  it('uses advisory lock for check-in', async () => {
    const { service, manager } = setup();

    await service.checkIn('t', 'c', 'l', 'u');

    expect(manager.query.mock.calls.filter(
      ([sql]: string[]) => sql.includes('pg_advisory_xact_lock'),
    )).toHaveLength(1);
    expect(manager.query.mock.calls[0][0]).toContain(
      'pg_advisory_xact_lock',
    );
  });

  it('uses advisory lock for withdrawal', async () => {
    const { service, manager } = setup({
      existing: { status: 'CHECKED_IN' },
    });

    await service.withdrawCheckin('t', 'c', 'l', 'u');

    expect(manager.query.mock.calls.filter(
      ([sql]: string[]) => sql.includes('pg_advisory_xact_lock'),
    )).toHaveLength(1);
  });

  it('creates a CHECKED_IN record', async () => {
    const { service } = setup();
    const result = await service.checkIn('t', 'c', 'l', 'u');
    expect(result.status).toBe('CHECKED_IN');
  });

  it('does not duplicate an active check-in', async () => {
    const { service, checkins } = setup({
      existing: { status: 'CHECKED_IN' },
    });
    await service.checkIn('t', 'c', 'l', 'u');
    expect(checkins.save).not.toHaveBeenCalled();
  });

  it('reactivates a withdrawn check-in', async () => {
    const { service } = setup({
      existing: { status: 'WITHDRAWN' },
    });
    const result = await service.checkIn('t', 'c', 'l', 'u');
    expect(result.status).toBe('CHECKED_IN');
  });

  it('withdraws an active check-in', async () => {
    const { service } = setup({
      existing: { status: 'CHECKED_IN' },
    });
    const result = await service.withdrawCheckin('t', 'c', 'l', 'u');
    expect(result.status).toBe('WITHDRAWN');
  });

  it('requires approved course enrollment', async () => {
    const { service } = setup({ approved: false });
    await expect(
      service.checkIn('t', 'c', 'l', 'u'),
    ).rejects.toThrow('Approved course enrollment required');
  });

  it('rejects check-in while the course is not published', async () => {
    const { service, checkins } = setup({ courseStatus: 'DRAFT' });
    await expect(service.checkIn('t', 'c', 'l', 'u'))
      .rejects.toThrow('Course is not published');
    expect(checkins.save).not.toHaveBeenCalled();
  });

  it('rejects disabled check-in', async () => {
    const { service } = setup({ enabled: false });
    await expect(
      service.checkIn('t', 'c', 'l', 'u'),
    ).rejects.toThrow('Lesson check-in disabled');
  });

  it('rejects unscheduled lessons', async () => {
    const { service } = setup({ lessonStatus: 'DRAFT' });
    await expect(
      service.checkIn('t', 'c', 'l', 'u'),
    ).rejects.toThrow('Lesson is not scheduled');
  });

  it('rejects check-in after lesson start', async () => {
    const { service } = setup({ started: true });
    await expect(
      service.checkIn('t', 'c', 'l', 'u'),
    ).rejects.toThrow('Lesson already started');
  });
  it("lists lesson checkins with tenant isolation", async () => {
    const { service } = setup();
    const find = vi.fn().mockResolvedValue([
      { status: "CHECKED_IN" }, { status: "WITHDRAWN" },
    ]);
    (service as any).dataSource.getRepository = vi.fn(() => ({ find }));
    const result = await service.listLessonCheckins("t", "c", "l");
    expect(result.map(x => x.status)).toEqual(["CHECKED_IN", "WITHDRAWN"]);
    expect(find).toHaveBeenCalledWith({
      where: { tenantId: "t", courseId: "c", lessonId: "l" },
      order: { checkedInAt: "ASC" },
    });
  });


  it('rejects check-in and withdrawal without self-service', async () => {
    const { service, manager, checkins } = setup();
    manager.query.mockImplementation(async (sql: string) =>
      sql.includes('public_registration') ? [{}] : []);

    await expect(service.checkIn('t', 'c', 'l', 'u'))
      .rejects.toThrow('Lesson check-in disabled');
    await expect(service.withdrawCheckin('t', 'c', 'l', 'u'))
      .rejects.toThrow('Lesson check-in disabled');
    expect(checkins.save).not.toHaveBeenCalled();
  });
});
