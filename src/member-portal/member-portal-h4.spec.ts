import { MemberPortalController } from './member-portal.controller.js';
import { describe, it, expect, vi } from "vitest";
import { MemberPortalService } from "./member-portal.service.js";

function setup() {
  const enrollments = { find: vi.fn().mockResolvedValue([]) };
  const checkins = { find: vi.fn().mockResolvedValue([]) };
  const attendances = { find: vi.fn().mockResolvedValue([]) };
  const courses = { find: vi.fn().mockResolvedValue([]) };
  const service = new MemberPortalService(
    {} as any, enrollments as any, checkins as any, attendances as any,
    courses as any, {} as any, {} as any, {} as any,
  );
  return { service, enrollments, checkins, attendances, courses };
}

describe("MemberPortal H4 personal reads", () => {
  it("filters course enrollments by tenant and user", async () => {
    const { service, enrollments } = setup();
    await service.getCourseEnrollments("t", "u");
    expect(enrollments.find).toHaveBeenCalledWith({
      where: { tenantId: "t", userId: "u" },
      order: { requestedAt: "DESC" },
    });
  });
  it("adds course titles from the same tenant", async () => {
    const { service, enrollments, courses } = setup();
    enrollments.find.mockResolvedValue([
      { id: "e1", courseId: "c1" }, { id: "e2", courseId: "c2" },
    ]);
    courses.find.mockResolvedValue([{ id: "c1", title: "Yoga" }]);

    await expect(service.getCourseEnrollments("t", "u")).resolves.toEqual([
      { id: "e1", courseId: "c1", courseTitle: "Yoga" },
      { id: "e2", courseId: "c2", courseTitle: null },
    ]);
    expect(courses.find.mock.calls[0][0].where.tenantId).toBe("t");
  });
  it("filters lesson checkins by tenant and user", async () => {
    const { service, checkins } = setup();
    await service.getLessonCheckins("t", "u");
    expect(checkins.find).toHaveBeenCalledWith({ where: { tenantId: "t", userId: "u" } });
  });
  it("filters lesson attendances by tenant and user", async () => {
    const { service, attendances } = setup();
    await service.getLessonAttendances("t", "u");
    expect(attendances.find).toHaveBeenCalledWith({ where: { tenantId: "t", userId: "u" } });
  });
  it("delegates personal course enrollments", async () => {
    const portal = { getCourseEnrollments: vi.fn().mockResolvedValue([]) };
    const controller = new MemberPortalController(portal as any);
    await controller.getCourseEnrollments("t", "u");
    expect(portal.getCourseEnrollments).toHaveBeenCalledWith("t", "u");
  });

  it("delegates personal lesson checkins", async () => {
    const portal = { getLessonCheckins: vi.fn().mockResolvedValue([]) };
    const controller = new MemberPortalController(portal as any);
    await controller.getLessonCheckins("t", "u");
    expect(portal.getLessonCheckins).toHaveBeenCalledWith("t", "u");
  });

  it("delegates personal lesson attendances", async () => {
    const portal = { getLessonAttendances: vi.fn().mockResolvedValue([]) };
    const controller = new MemberPortalController(portal as any);
    await controller.getLessonAttendances("t", "u");
    expect(portal.getLessonAttendances).toHaveBeenCalledWith("t", "u");
  });

});
