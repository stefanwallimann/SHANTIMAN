import { describe, it, expect, vi } from 'vitest';
import { LessonsController } from './lessons.controller.js';
import { LessonsService } from './lessons.service.js';
import { LessonCheckinService } from './lesson-checkin.service.js';
import { LessonAttendanceService } from './lesson-attendance.service.js';

describe('LessonsController status endpoint', () => {
  it('delegates status change with tenant context', async () => {
    const service = {
      changeStatus: vi.fn().mockResolvedValue({ status: 'SCHEDULED' }),
    };

    const controller = new LessonsController(
      service as unknown as LessonsService, {} as LessonCheckinService, {} as LessonAttendanceService,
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
    const controller = new LessonsController(service as unknown as LessonsService, {} as LessonCheckinService, {} as LessonAttendanceService);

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
    const controller = new LessonsController(service as unknown as LessonsService, {} as LessonCheckinService, {} as LessonAttendanceService);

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
    const controller = new LessonsController(service as unknown as LessonsService, {} as LessonCheckinService, {} as LessonAttendanceService);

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
    const controller = new LessonsController(service as unknown as LessonsService, {} as LessonCheckinService, {} as LessonAttendanceService);

    await controller.createReplacementLesson(
      "tenant-1", "course-1", "lesson-1", "user-1",
      { startsAt: "2027-04-12T16:00:00Z" },
    );

    expect(service.createReplacementLesson).toHaveBeenCalledWith(
      "tenant-1", "course-1", "lesson-1", "user-1",
      { startsAt: "2027-04-12T16:00:00Z" },
    );
  });
  it("delegates member checkin", async () => {
    const checkin = { checkIn: vi.fn().mockResolvedValue({}) };
    const controller = new LessonsController({} as LessonsService, checkin as any, {} as LessonAttendanceService);
    await controller.checkIn("t", "c", "l", "member");
    expect(checkin.checkIn).toHaveBeenCalledWith("t", "c", "l", "member");
  });

  it("delegates checkin withdrawal", async () => {
    const checkin = { withdrawCheckin: vi.fn().mockResolvedValue({}) };
    const controller = new LessonsController({} as LessonsService, checkin as any, {} as LessonAttendanceService);
    await controller.withdrawCheckin("t", "c", "l", "member");
    expect(checkin.withdrawCheckin).toHaveBeenCalledWith("t", "c", "l", "member");
  });

  it("delegates attendance recording", async () => {
    const attendance = { recordAttendance: vi.fn().mockResolvedValue({}) };
    const controller = new LessonsController({} as LessonsService, {} as LessonCheckinService, attendance as any);
    await controller.recordAttendance("t", "c", "l", "member", "trainer", { status: "PRESENT" });
    expect(attendance.recordAttendance).toHaveBeenCalledWith("t", "c", "l", "member", "trainer", "PRESENT");
  });

  it("delegates attendance correction", async () => {
    const attendance = { correctAttendance: vi.fn().mockResolvedValue({}) };
    const controller = new LessonsController({} as LessonsService, {} as LessonCheckinService, attendance as any);
    await controller.correctAttendance("t", "c", "l", "member", "trainer", { status: "ABSENT" });
    expect(attendance.correctAttendance).toHaveBeenCalledWith("t", "c", "l", "member", "trainer", "ABSENT");
  });

  it("lists lesson checkins for authorized trainer", async () => {
    const checkin = { listLessonCheckins: vi.fn().mockResolvedValue([]) };
    const attendance = { assertCanRecordAttendance: vi.fn().mockResolvedValue(undefined) };
    const controller = new LessonsController({} as LessonsService, checkin as any, attendance as any);
    await controller.listLessonCheckins("t", "c", "l", "trainer");
    expect(attendance.assertCanRecordAttendance).toHaveBeenCalledWith("t", "c", "l", "trainer");
    expect(checkin.listLessonCheckins).toHaveBeenCalledWith("t", "c", "l");
  });

  it("rejects unauthorized lesson checkin listing", async () => {
    const checkin = { listLessonCheckins: vi.fn() };
    const attendance = { assertCanRecordAttendance: vi.fn().mockRejectedValue(new Error("Forbidden")) };
    const controller = new LessonsController({} as LessonsService, checkin as any, attendance as any);
    await expect(controller.listLessonCheckins("t", "c", "l", "member")).rejects.toThrow("Forbidden");
    expect(checkin.listLessonCheckins).not.toHaveBeenCalled();
  });

  it("lists lesson attendances for authorized trainer", async () => {
    const attendance = {
      assertCanRecordAttendance: vi.fn().mockResolvedValue(undefined),
      listLessonAttendances: vi.fn().mockResolvedValue([]),
    };
    const controller = new LessonsController({} as LessonsService, {} as LessonCheckinService, attendance as any);
    await controller.listLessonAttendances("t", "c", "l", "trainer");
    expect(attendance.assertCanRecordAttendance).toHaveBeenCalledWith("t", "c", "l", "trainer");
    expect(attendance.listLessonAttendances).toHaveBeenCalledWith("t", "c", "l");
  });

  it("rejects unauthorized lesson attendance listing", async () => {
    const attendance = {
      assertCanRecordAttendance: vi.fn().mockRejectedValue(new Error("Forbidden")),
      listLessonAttendances: vi.fn(),
    };
    const controller = new LessonsController({} as LessonsService, {} as LessonCheckinService, attendance as any);
    await expect(controller.listLessonAttendances("t", "c", "l", "member")).rejects.toThrow("Forbidden");
    expect(attendance.listLessonAttendances).not.toHaveBeenCalled();
  });

});
