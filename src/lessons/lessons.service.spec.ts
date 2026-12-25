import { ForbiddenException } from '@nestjs/common';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Repository, DataSource, Not } from 'typeorm';

import { LessonsService } from './lessons.service.js';
import { Lesson } from './entities/lesson.entity.js';
import { CoursesService } from '../courses/courses.service.js';
import * as notifications from '../notifications/course-notifications.js';

vi.mock('../notifications/course-notifications.js');

describe('LessonsService', () => {
  const tenantId = 'tenant-1';
  const courseId = 'course-1';
  const actorId = 'user-1';

  let service: LessonsService;
  let lessonTrainers: { assignDefault: ReturnType<typeof vi.fn> };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let manager: { query: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let attendanceService: { assertCanRecordAttendance: ReturnType<typeof vi.fn> };
  let coursesService: {
    assertCanManageCourse: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    findVisible: ReturnType<typeof vi.fn>;
    canViewDrafts: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repository = {
      create: vi.fn(values => values),
      save: vi.fn(async values => ({ ...values, id: 'lesson-1' })),
      find: vi.fn(),
      findOne: vi.fn(),
      update: vi.fn().mockResolvedValue({ affected: 3 }),
    };

    coursesService = {
      assertCanManageCourse: vi.fn().mockResolvedValue({ id: courseId }),
      findOne: vi.fn().mockResolvedValue({ id: courseId }),
      findVisible: vi.fn().mockResolvedValue({ id: courseId }),
      canViewDrafts: vi.fn().mockResolvedValue(true),
    };

    manager = {
      query: vi.fn().mockResolvedValue([{ timezone: "Europe/Zurich" }]),
      create: vi.fn((_entity, values) => values),
      save: vi.fn(async (_entity, values) => {
        if (!Array.isArray(values)) return repository.save(values);
        return values.length === 1
          ? [await repository.save(values[0])]
          : values;
      }),
      update: vi.fn().mockResolvedValue({ affected: 2 }),
    };
    dataSource = {
      transaction: vi.fn(async callback => callback(manager)),
    };

    attendanceService = { assertCanRecordAttendance: vi.fn().mockResolvedValue(undefined) };
    service = new LessonsService(
      repository as unknown as Repository<Lesson>,
      coursesService as unknown as CoursesService,
      dataSource as unknown as DataSource,
      attendanceService as any,
      (lessonTrainers = { assignDefault: vi.fn() }) as any,
    );
  });

  it('creates lesson for authorized user', async () => {
    const result = await service.create(
      tenantId, courseId, actorId,
      { startsAt: '2027-01-10T10:00:00Z' },
    );

    expect(result.id).toBe('lesson-1');
    expect(coursesService.assertCanManageCourse).toHaveBeenCalledWith(
      tenantId, courseId, actorId,
    );
  });

  it('plans the default trainer for new lessons', async () => {
    const dto = { startsAt: '2027-01-10T10:00:00Z' };
    await service.create(tenantId, courseId, actorId, dto);
    expect(lessonTrainers.assignDefault).toHaveBeenLastCalledWith(
      manager, tenantId, courseId, ['lesson-1'], actorId,
    );

    await service.createWeeklySeries(tenantId, courseId, actorId, dto, 3);
    expect(lessonTrainers.assignDefault.mock.lastCall?.[3]).toHaveLength(3);
  });

  it('sets tenant and course server-side', async () => {
    const result = await service.create(
      tenantId, courseId, actorId,
      { startsAt: '2027-01-10T10:00:00Z' },
    );

    expect(result.tenantId).toBe(tenantId);
    expect(result.courseId).toBe(courseId);
  });

  it('creates lesson as DRAFT', async () => {
    const result = await service.create(
      tenantId, courseId, actorId,
      { startsAt: '2027-01-10T10:00:00Z' },
    );

    expect(result.status).toBe('DRAFT');
  });

  it('rejects unauthorized lesson creation', async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(
      new Error('Course management not permitted'),
    );

    await expect(
      service.create(
        tenantId, courseId, actorId,
        { startsAt: '2027-01-10T10:00:00Z' },
      ),
    ).rejects.toThrow('Course management not permitted');

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("lists lessons within tenant and course", async () => {
    repository.find.mockResolvedValue([]);

    await service.findAll(tenantId, courseId, actorId);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId, courseId },
      }),
    );
  });

  it("hides draft lessons from members in the list", async () => {
    coursesService.canViewDrafts.mockResolvedValue(false);
    repository.find.mockResolvedValue([]);

    await service.findAll(tenantId, courseId, actorId);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId, courseId, status: Not("DRAFT") },
      }),
    );
  });

  it("hides lessons of a draft course from members", async () => {
    coursesService.findVisible.mockRejectedValue(new Error("Course not found"));

    await expect(service.findAll(tenantId, courseId, actorId))
      .rejects.toThrow("Course not found");
    await expect(service.findVisible(tenantId, courseId, "lesson-1", actorId))
      .rejects.toThrow("Course not found");
    expect(repository.find).not.toHaveBeenCalled();
  });

  it("hides a single draft lesson from members", async () => {
    coursesService.canViewDrafts.mockResolvedValue(false);
    repository.findOne.mockResolvedValue({ id: "lesson-1", status: "DRAFT" });

    await expect(
      service.findVisible(tenantId, courseId, "lesson-1", actorId),
    ).rejects.toThrow("Lesson not found");
  });

  it("shows draft lessons to staff and scheduled lessons to members", async () => {
    repository.findOne.mockResolvedValue({ id: "lesson-1", status: "DRAFT" });
    await expect(
      service.findVisible(tenantId, courseId, "lesson-1", actorId),
    ).resolves.toMatchObject({ id: "lesson-1" });

    coursesService.canViewDrafts.mockResolvedValue(false);
    repository.findOne.mockResolvedValue({ id: "lesson-1", status: "SCHEDULED" });
    await expect(
      service.findVisible(tenantId, courseId, "lesson-1", actorId),
    ).resolves.toMatchObject({ id: "lesson-1" });
  });

  it("reads lesson using tenant course and lesson id", async () => {
    repository.findOne.mockResolvedValue({
      id: "lesson-1", tenantId, courseId,
    });

    await service.findOne(tenantId, courseId, "lesson-1");

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { tenantId, courseId, id: "lesson-1" },
    });
  });

  it("rejects missing or foreign lesson", async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.findOne(tenantId, courseId, "foreign-lesson"),
    ).rejects.toThrow("Lesson not found");
  });

  it("updates allowed lesson fields", async () => {
    repository.findOne.mockResolvedValue({
      id: "lesson-1", tenantId, courseId,
      locationOverride: "Old",
    });

    const result = await service.update(
      tenantId, courseId, "lesson-1", actorId,
      { locationOverride: "New" },
    );

    expect(result.locationOverride).toBe("New");
    expect(repository.save).toHaveBeenCalled();
  });

  it("reports changes of scheduled lessons only", async () => {
    const startsAt = new Date("2027-01-10T10:00:00Z");
    const change = () => service.update(
      tenantId, courseId, "lesson-1", actorId,
      { startsAt: "2027-01-11T10:00:00Z" },
    );

    repository.findOne.mockResolvedValue({ status: "DRAFT", startsAt });
    await change();
    expect(notifications.notifyLessonChanged).not.toHaveBeenCalled();

    repository.findOne.mockResolvedValue({ status: "SCHEDULED", startsAt });
    await change();
    expect(notifications.notifyLessonChanged).toHaveBeenCalledWith(
      manager, { id: courseId }, expect.objectContaining({ startsAt }),
      expect.objectContaining({ startsAt: new Date("2027-01-11T10:00:00Z") }),
      actorId,
    );
  });

  it("reports a cancelled lesson", async () => {
    repository.findOne.mockResolvedValue({ status: "SCHEDULED" });
    await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "CANCELLED",
    );
    expect(notifications.notifyLessonCancelled).toHaveBeenCalledOnce();
  });

  it("reports a replacement lesson on release, not on reopening", async () => {
    const startsAt = new Date("2027-01-10T10:00:00Z");
    const load = (status: string) => repository.findOne
      .mockResolvedValueOnce({ status, replacementForLessonId: "original" })
      .mockResolvedValueOnce({ status: "CANCELLED", startsAt });

    load("DRAFT");
    await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "SCHEDULED",
    );
    expect(notifications.notifyReplacementReleased).toHaveBeenCalledWith(
      manager, { id: courseId }, expect.anything(), startsAt, actorId,
    );

    load("COMPLETED");
    await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "SCHEDULED",
    );
    expect(notifications.notifyReplacementReleased).toHaveBeenCalledOnce();
  });

  it("protects server-controlled lesson fields", async () => {
    repository.findOne.mockResolvedValue({
      id: "lesson-1", tenantId, courseId,
      status: "DRAFT",
      completedAt: null,
    });

    const result = await service.update(
      tenantId, courseId, "lesson-1", actorId,
      {
        locationOverride: "Studio A",
        status: "COMPLETED",
        completedAt: new Date(),
      } as any,
    );

    expect(result.status).toBe("DRAFT");
    expect(result.completedAt).toBeNull();
  });

  it("rejects unauthorized lesson update", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(
      new ForbiddenException("Course management not permitted"),
    );

    await expect(
      service.update(
        tenantId, courseId, "lesson-1", actorId,
        { locationOverride: "No" },
      ),
    ).rejects.toThrow("Course management not permitted");

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("completes lesson with effective values", async () => {
    coursesService.assertCanManageCourse.mockResolvedValue({
      defaultLocation: "Studio A",
      defaultDurationMinutes: 60,
      defaultCapacity: 12,
    });
    repository.findOne.mockResolvedValue({
      status: "SCHEDULED",
      locationOverride: "Studio B",
      durationOverrideMinutes: null,
      capacityOverride: 8,
    });

    const result = await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "COMPLETED",
    );

    expect(result.status).toBe("COMPLETED");
    expect(result.completedLocation).toBe("Studio B");
    expect(result.completedDurationMinutes).toBe(60);
    expect(result.completedCapacity).toBe(8);
    expect(result.completedByUserId).toBe(actorId);
  });

  it("preserves completion values on reopening", async () => {
    repository.findOne.mockResolvedValue({
      status: "COMPLETED",
      completedLocation: "Historic",
      completedDurationMinutes: 75,
      completedCapacity: 10,
    });

    const result = await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "SCHEDULED",
    );

    expect(result.status).toBe("SCHEDULED");
    expect(result.completedLocation).toBe("Historic");
    expect(result.completedDurationMinutes).toBe(75);
  });

  it("refreshes completion values on recompletion", async () => {
    coursesService.assertCanManageCourse.mockResolvedValue({
      defaultLocation: "New Studio",
      defaultDurationMinutes: 90,
      defaultCapacity: 15,
    });
    repository.findOne.mockResolvedValue({
      status: "SCHEDULED",
      completedLocation: "Old Studio",
      completedDurationMinutes: 60,
    });

    const result = await service.changeStatus(
      tenantId, courseId, "lesson-1", actorId, "COMPLETED",
    );

    expect(result.completedLocation).toBe("New Studio");
    expect(result.completedDurationMinutes).toBe(90);
    expect(result.completedCapacity).toBe(15);
  });

  it("rejects invalid lesson status transition", async () => {
    repository.findOne.mockResolvedValue({ status: "COMPLETED" });

    await expect(
      service.changeStatus(
        tenantId, courseId, "lesson-1", actorId, "CANCELLED",
      ),
    ).rejects.toThrow("Invalid lesson status transition");
  });

  it("rejects unauthorized lesson completion", async () => {
    attendanceService.assertCanRecordAttendance.mockRejectedValue(new ForbiddenException("Course management not permitted"));
    coursesService.assertCanManageCourse.mockRejectedValue(new ForbiddenException("Course management not permitted"));
    await expect(service.changeStatus(tenantId, courseId, "lesson-1", actorId, "COMPLETED")).rejects.toThrow("Course management not permitted");
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("rejects unauthorized lesson reopening", async () => {
    attendanceService.assertCanRecordAttendance.mockRejectedValue(new ForbiddenException("Course management not permitted"));
    coursesService.assertCanManageCourse.mockRejectedValue(new ForbiddenException("Course management not permitted"));
    await expect(service.changeStatus(tenantId, courseId, "lesson-1", actorId, "SCHEDULED")).rejects.toThrow("Course management not permitted");
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("allows authorized trainer to complete lesson", async () => {
    repository.findOne.mockResolvedValue({ status: "SCHEDULED" });
    const result = await service.changeStatus(tenantId, courseId, "lesson-1", actorId, "COMPLETED");
    expect(result.status).toBe("COMPLETED");
    expect(coursesService.assertCanManageCourse).toHaveBeenCalledWith(tenantId, courseId, actorId);
  });

  it("allows assigned lesson trainer to complete lesson", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(new ForbiddenException("Course management not permitted"));
    repository.findOne.mockResolvedValue({ status: "SCHEDULED" });
    const result = await service.changeStatus(tenantId, courseId, "lesson-1", actorId, "COMPLETED");
    expect(result.status).toBe("COMPLETED");
    expect(attendanceService.assertCanRecordAttendance).toHaveBeenCalledWith(tenantId, courseId, "lesson-1", actorId);
  });

  it("propagates non-authorization errors", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(new Error("Database unavailable"));
    await expect(service.changeStatus(tenantId, courseId, "lesson-1", actorId, "COMPLETED")).rejects.toThrow("Database unavailable");
    expect(attendanceService.assertCanRecordAttendance).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it("preserves all completion metadata on reopening", async () => {
    const completedAt = new Date("2027-03-01T10:00:00Z");
    repository.findOne.mockResolvedValue({
      status: "COMPLETED", completedAt, completedByUserId: "original-trainer",
      completedLocation: "Studio A", completedDurationMinutes: 75, completedCapacity: 10,
    });
    const result = await service.changeStatus(tenantId, courseId, "lesson-1", actorId, "SCHEDULED");
    expect(result.status).toBe("SCHEDULED");
    expect(result.completedAt).toBe(completedAt);
    expect(result.completedByUserId).toBe("original-trainer");
    expect(result.completedLocation).toBe("Studio A");
    expect(result.completedDurationMinutes).toBe(75);
    expect(result.completedCapacity).toBe(10);
  });

  it("creates weekly series with shared group", async () => {
    const lessons = await service.createWeeklySeries(
      tenantId, courseId, actorId,
      { startsAt: "2027-03-22T17:00:00Z" }, 3,
    );

    expect(lessons).toHaveLength(3);
    expect(new Set(lessons.map(l => l.recurrenceGroupId)).size).toBe(1);
    expect(lessons.every(l => l.status === "DRAFT")).toBe(true);
  });

  it("creates weekly series across DST", async () => {
    const lessons = await service.createWeeklySeries(
      tenantId, courseId, actorId,
      { startsAt: "2027-03-22T17:00:00Z" }, 3,
    );

    expect(lessons.map(l => l.startsAt.toISOString())).toEqual([
      "2027-03-22T17:00:00.000Z",
      "2027-03-29T16:00:00.000Z",
      "2027-04-05T16:00:00.000Z",
    ]);
  });

  it("rejects weekly series for missing studio", async () => {
    manager.query.mockResolvedValueOnce([]);

    await expect(
      service.createWeeklySeries(
        tenantId, courseId, actorId,
        { startsAt: "2027-03-22T17:00:00Z" }, 3,
      ),
    ).rejects.toThrow("Studio not found");

    expect(manager.save).not.toHaveBeenCalled();
  });

  it("rejects unauthorized weekly series", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(
      new ForbiddenException("Course management not permitted"),
    );

    await expect(
      service.createWeeklySeries(
        tenantId, courseId, actorId,
        { startsAt: "2027-03-22T17:00:00Z" }, 3,
      ),
    ).rejects.toThrow("Course management not permitted");

    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it("marks edited series lesson as exception", async () => {
    repository.findOne.mockResolvedValue({
      id: "lesson-1",
      recurrenceGroupId: "group-1",
      isRecurrenceException: false,
    });

    const result = await service.update(
      tenantId, courseId, "lesson-1", actorId,
      { locationOverride: "Studio B" },
    );

    expect(result.isRecurrenceException).toBe(true);
  });

  it("does not mark standalone lesson as exception", async () => {
    repository.findOne.mockResolvedValue({
      id: "lesson-1",
      recurrenceGroupId: null,
      isRecurrenceException: false,
    });

    const result = await service.update(
      tenantId, courseId, "lesson-1", actorId,
      { locationOverride: "Studio B" },
    );

    expect(result.isRecurrenceException).toBe(false);
  });

  it("updates only unprotected series lessons", async () => {
    const affected = await service.updateSeries(
      tenantId, courseId, actorId, "group-1",
      { locationOverride: "Studio B" },
    );

    expect(affected).toBe(2);
    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId,
        courseId,
        recurrenceGroupId: "group-1",
        isRecurrenceException: false,
        status: "DRAFT",
      }),
      { locationOverride: "Studio B" },
    );
  });

  it("ignores protected fields in series update", async () => {
    await service.updateSeries(
      tenantId, courseId, actorId, "group-1",
      { locationOverride: "Studio B", status: "COMPLETED" } as any,
    );

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { locationOverride: "Studio B" },
    );
  });

  it("skips empty series updates", async () => {
    const affected = await service.updateSeries(
      tenantId, courseId, actorId, "group-1", {},
    );

    expect(affected).toBe(0);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it("updates selected series lessons", async () => {
    await service.updateSelectedSeriesLessons(
      tenantId, courseId, actorId, "group-1",
      ["lesson-1", "lesson-2"],
      { locationOverride: "Studio B" },
    );

    const criteria = manager.update.mock.calls[0][1];

    expect(criteria.tenantId).toBe(tenantId);
    expect(criteria.courseId).toBe(courseId);
    expect(criteria.recurrenceGroupId).toBe("group-1");
    expect(criteria.id).toBeDefined();
  });

  it("skips empty selected lesson list", async () => {
    const result = await service.updateSelectedSeriesLessons(
      tenantId, courseId, actorId, "group-1", [],
      { locationOverride: "Studio B" },
    );

    expect(result).toBe(0);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it("protects exceptions and completed lessons in selection", async () => {
    await service.updateSelectedSeriesLessons(
      tenantId, courseId, actorId, "group-1",
      ["lesson-1"],
      { capacityOverride: 10 },
    );

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        isRecurrenceException: false,
        status: "DRAFT",
      }),
      { capacityOverride: 10 },
    );
  });

  it("creates linked replacement lesson", async () => {
    repository.findOne.mockResolvedValue({
      id: "original-1", tenantId, courseId, status: "CANCELLED",
    });

    const result = await service.createReplacementLesson(
      tenantId, courseId, "original-1", actorId,
      { startsAt: "2027-04-12T16:00:00Z" },
    );

    expect(result.replacementForLessonId).toBe("original-1");
    expect(result.status).toBe("DRAFT");
    expect(result.recurrenceGroupId).toBeNull();
  });

  it("preserves original lesson", async () => {
    const original = {
      id: "original-1", tenantId, courseId, status: "CANCELLED",
    };
    repository.findOne.mockResolvedValue(original);

    await service.createReplacementLesson(
      tenantId, courseId, "original-1", actorId,
      { startsAt: "2027-04-12T16:00:00Z" },
    );

    expect(original.status).toBe("CANCELLED");
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it("replaces only cancelled lessons", async () => {
    repository.findOne.mockResolvedValue({ id: "original-1", status: "SCHEDULED" });

    await expect(
      service.createReplacementLesson(
        tenantId, courseId, "original-1", actorId,
        { startsAt: "2027-04-12T16:00:00Z" },
      ),
    ).rejects.toThrow("Only a cancelled lesson");

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("protects completed lessons from changes", async () => {
    repository.findOne.mockResolvedValue({ id: "lesson-1", status: "COMPLETED" });

    await expect(
      service.update(tenantId, courseId, "lesson-1", actorId, { capacityOverride: 5 }),
    ).rejects.toThrow("Completed lesson");

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("releases only draft lessons of the series", async () => {
    await expect(
      service.releaseSeries(tenantId, courseId, actorId, "group-1"),
    ).resolves.toBe(3);

    expect(repository.update).toHaveBeenCalledWith(
      { tenantId, courseId, recurrenceGroupId: "group-1", status: "DRAFT" },
      { status: "SCHEDULED" },
    );
  });

  it("rejects unauthorized series release", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(
      new ForbiddenException("Course management not permitted"),
    );

    await expect(
      service.releaseSeries(tenantId, courseId, actorId, "group-1"),
    ).rejects.toThrow("Course management not permitted");

    expect(repository.update).not.toHaveBeenCalled();
  });

  it("rejects missing original lesson", async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.createReplacementLesson(
        tenantId, courseId, "missing", actorId,
        { startsAt: "2027-04-12T16:00:00Z" },
      ),
    ).rejects.toThrow("Lesson not found");

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("rejects unauthorized replacement", async () => {
    coursesService.assertCanManageCourse.mockRejectedValue(
      new ForbiddenException("Course management not permitted"),
    );

    await expect(
      service.createReplacementLesson(
        tenantId, courseId, "original-1", actorId,
        { startsAt: "2027-04-12T16:00:00Z" },
      ),
    ).rejects.toThrow("Course management not permitted");

    expect(repository.save).not.toHaveBeenCalled();
  });
});
