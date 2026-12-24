import { describe, it, expect, vi } from 'vitest';
import { LessonsController } from './lessons.controller.js';
import { LessonsService } from './lessons.service.js';

describe('LessonsController status endpoint', () => {
  it('delegates status change with tenant context', async () => {
    const service = {
      changeStatus: vi.fn().mockResolvedValue({ status: 'SCHEDULED' }),
    };

    const controller = new LessonsController(
      service as unknown as LessonsService,
    );

    await controller.changeStatus(
      'tenant-1',
      'course-1',
      'lesson-1',
      'user-1',
      { status: 'SCHEDULED' },
    );

    expect(service.changeStatus).toHaveBeenCalledWith(
      'tenant-1',
      'course-1',
      'lesson-1',
      'user-1',
      'SCHEDULED',
    );
  });

  it("delegates weekly series creation", async () => {
    const service = {
      createWeeklySeries: vi.fn().mockResolvedValue([]),
    };
    const controller = new LessonsController(service as unknown as LessonsService);

    await controller.createWeeklySeries(
      "tenant-1", "course-1", "user-1",
      { startsAt: "2027-03-22T17:00:00Z", count: 3 },
    );

    expect(service.createWeeklySeries).toHaveBeenCalledWith(
      "tenant-1", "course-1", "user-1",
      { startsAt: "2027-03-22T17:00:00Z" }, 3,
    );
  });

  it("delegates series update", async () => {
    const service = { updateSeries: vi.fn().mockResolvedValue(2) };
    const controller = new LessonsController(service as unknown as LessonsService);

    await controller.updateSeries(
      "tenant-1", "course-1", "user-1", "group-1",
      { locationOverride: "Studio B" },
    );

    expect(service.updateSeries).toHaveBeenCalledWith(
      "tenant-1", "course-1", "user-1", "group-1",
      { locationOverride: "Studio B" },
    );
  });

  it("delegates selected series update", async () => {
    const service = {
      updateSelectedSeriesLessons: vi.fn().mockResolvedValue(1),
    };
    const controller = new LessonsController(service as unknown as LessonsService);

    await controller.updateSelectedSeriesLessons(
      "tenant-1", "course-1", "user-1", "group-1",
      { lessonIds: ["lesson-1"], capacityOverride: 10 },
    );

    expect(service.updateSelectedSeriesLessons).toHaveBeenCalledWith(
      "tenant-1", "course-1", "user-1", "group-1",
      ["lesson-1"], { capacityOverride: 10 },
    );
  });

  it("delegates replacement lesson creation", async () => {
    const service = {
      createReplacementLesson: vi.fn().mockResolvedValue({}),
    };
    const controller = new LessonsController(service as unknown as LessonsService);

    await controller.createReplacementLesson(
      "tenant-1", "course-1", "lesson-1", "user-1",
      { startsAt: "2027-04-12T16:00:00Z" },
    );

    expect(service.createReplacementLesson).toHaveBeenCalledWith(
      "tenant-1", "course-1", "lesson-1", "user-1",
      { startsAt: "2027-04-12T16:00:00Z" },
    );
  });
});
