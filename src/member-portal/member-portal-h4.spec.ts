import { MemberPortalController } from './member-portal.controller.js';
import { describe, it, expect, vi } from "vitest";
import { MemberPortalService } from "./member-portal.service.js";

function setup() {
  const enrollments = { find: vi.fn().mockResolvedValue([]) };
  const checkins = { find: vi.fn().mockResolvedValue([]) };
  const attendances = { find: vi.fn().mockResolvedValue([]) };
  const service = new MemberPortalService(
    {} as any, enrollments as any, checkins as any, attendances as any,
    {} as any, {} as any, {} as any,
  );
  return { service, enrollments, checkins, attendances };
}

describe("MemberPortal H4 personal reads", () => {
  it("filters course enrollments by tenant and user", async () => {
    const { service, enrollments } = setup();
    await service.getCourseEnrollments("t", "u");
    expect(enrollments.find).toHaveBeenCalledWith({ where: { tenantId: "t", userId: "u" } });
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
