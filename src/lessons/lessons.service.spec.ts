import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Repository } from 'typeorm';

import { LessonsService } from './lessons.service.js';
import { Lesson } from './entities/lesson.entity.js';
import { CoursesService } from '../courses/courses.service.js';

describe('LessonsService', () => {
  const tenantId = 'tenant-1';
  const courseId = 'course-1';
  const actorId = 'user-1';

  let service: LessonsService;
  let repository: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };
  let coursesService: {
    assertCanManageCourse: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    repository = {
      create: vi.fn(values => values),
      save: vi.fn(async values => ({ ...values, id: 'lesson-1' })),
      find: vi.fn(),
      findOne: vi.fn(),
    };

    coursesService = {
      assertCanManageCourse: vi.fn().mockResolvedValue({ id: courseId }),
      findOne: vi.fn().mockResolvedValue({ id: courseId }),
    };

    service = new LessonsService(
      repository as unknown as Repository<Lesson>,
      coursesService as unknown as CoursesService,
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

    await service.findAll(tenantId, courseId);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId, courseId },
      }),
    );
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
      new Error("Course management not permitted"),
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
});
