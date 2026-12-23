import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DataSource } from 'typeorm';
import { CourseResponsibilityService } from './course-responsibility.service.js';

describe('CourseResponsibilityService', () => {
  const tenantId = 'tenant-1';
  const courseId = 'course-1';
  const ownerId = 'owner-1';
  const trainerId = 'trainer-1';

  let service: CourseResponsibilityService;
  let manager: { query: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    manager = { query: vi.fn() };

    const dataSource = {
      transaction: vi.fn(async (callback) => callback(manager)),
    } as unknown as DataSource;

    service = new CourseResponsibilityService(dataSource);

    vi.spyOn(service, 'getBusinessOwnerId').mockResolvedValue(ownerId);
    vi.spyOn(service, 'isStaffMember').mockResolvedValue(true);
    vi.spyOn(service, 'isCourseTrainer').mockResolvedValue(true);

    manager.query.mockResolvedValue([{ id: courseId }]);
  });

  it('allows owner to transfer responsibility to trainer', async () => {
    await service.transferCourseResponsibility(
      tenantId, courseId, ownerId, trainerId,
    );

    expect(service.isStaffMember).toHaveBeenCalled();
    expect(service.isCourseTrainer).toHaveBeenCalled();
    expect(manager.query).toHaveBeenCalledTimes(2);
  });

  it('allows owner to assume responsibility', async () => {
    await service.transferCourseResponsibility(
      tenantId, courseId, ownerId, ownerId,
    );

    expect(service.isStaffMember).not.toHaveBeenCalled();
    expect(service.isCourseTrainer).not.toHaveBeenCalled();
    expect(manager.query).toHaveBeenCalledTimes(2);
  });

  it('rejects non-owner', async () => {
    await expect(
      service.transferCourseResponsibility(
        tenantId, courseId, trainerId, ownerId,
      ),
    ).rejects.toThrow('Only BUSINESS_OWNER');

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("rejects missing staff", async () => {
    vi.mocked(service.isStaffMember).mockResolvedValue(false);

    await expect(
      service.transferCourseResponsibility(
        tenantId, courseId, ownerId, trainerId,
      ),
    ).rejects.toThrow("STAFF_MEMBER");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("rejects missing course trainer", async () => {
    vi.mocked(service.isCourseTrainer).mockResolvedValue(false);

    await expect(
      service.transferCourseResponsibility(
        tenantId, courseId, ownerId, trainerId,
      ),
    ).rejects.toThrow("CourseTrainer");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("rejects missing course", async () => {
    manager.query.mockResolvedValueOnce([]);

    await expect(
      service.transferCourseResponsibility(
        tenantId, courseId, ownerId, trainerId,
      ),
    ).rejects.toThrow("Course not found");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("does not update when authorization fails", async () => {
    await expect(
      service.transferCourseResponsibility(
        tenantId, courseId, trainerId, ownerId,
      ),
    ).rejects.toThrow();

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("staff removal succeeds", async () => {
    manager.query.mockResolvedValueOnce([{ user_id: trainerId }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ user_id: trainerId }]);

    await service.removeStaffMemberFromStudio(
      tenantId, ownerId, trainerId,
    );

    expect(manager.query).toHaveBeenCalledTimes(5);
  });

  it("staff removal rejects missing membership", async () => {
    manager.query.mockResolvedValueOnce([]);

    await expect(
      service.removeStaffMemberFromStudio(
        tenantId, ownerId, trainerId,
      ),
    ).rejects.toThrow("Studio membership not found");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("staff removal rejects non-owner", async () => {
    await expect(
      service.removeStaffMemberFromStudio(
        tenantId, trainerId, trainerId,
      ),
    ).rejects.toThrow("BUSINESS_OWNER");

    expect(manager.query).not.toHaveBeenCalled();
  });

  it("staff removal rejects owner self-removal", async () => {
    await expect(
      service.removeStaffMemberFromStudio(
        tenantId, ownerId, ownerId,
      ),
    ).rejects.toThrow("BUSINESS_OWNER");

    expect(manager.query).not.toHaveBeenCalled();
  });

  it("staff removal rejects missing assignment", async () => {
    vi.mocked(service.isStaffMember).mockResolvedValue(false);

    await expect(
      service.removeStaffMemberFromStudio(
        tenantId, ownerId, trainerId,
      ),
    ).rejects.toThrow("STAFF_MEMBER assignment not found");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("staff removal aborts on trainer deletion error", async () => {
    manager.query
      .mockResolvedValueOnce([{ user_id: trainerId }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("FK violation"));

    await expect(
      service.removeStaffMemberFromStudio(
        tenantId, ownerId, trainerId,
      ),
    ).rejects.toThrow("FK violation");

    expect(manager.query).toHaveBeenCalledTimes(4);
    expect(
      manager.query.mock.calls.some(
        ([sql]) => String(sql).includes("DELETE FROM tenant_user_roles"),
      ),
    ).toBe(false);
  });

  it("owner transfer succeeds", async () => {
    manager.query
      .mockResolvedValueOnce([{ id: tenantId }])
      .mockResolvedValueOnce([{ user_id: trainerId }])
      .mockResolvedValueOnce([{ id: "role-1" }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    await service.transferBusinessOwner(tenantId, ownerId, trainerId);

    expect(manager.query).toHaveBeenCalledTimes(6);
  });

  it("owner transfer rejects missing successor membership", async () => {
    manager.query
      .mockResolvedValueOnce([{ id: tenantId }])
      .mockResolvedValueOnce([]);

    await expect(
      service.transferBusinessOwner(tenantId, ownerId, trainerId),
    ).rejects.toThrow("New owner is not a studio member");

    expect(manager.query).toHaveBeenCalledTimes(2);
  });

  it("owner transfer rejects invalid current owner", async () => {
    manager.query.mockResolvedValueOnce([{ id: tenantId }]);

    await expect(
      service.transferBusinessOwner(tenantId, trainerId, ownerId),
    ).rejects.toThrow("Invalid BUSINESS_OWNER transfer");

    expect(manager.query).toHaveBeenCalledTimes(1);
  });

  it("owner transfer aborts on insert failure", async () => {
    manager.query
      .mockResolvedValueOnce([{ id: tenantId }])
      .mockResolvedValueOnce([{ user_id: trainerId }])
      .mockResolvedValueOnce([{ id: "role-1" }])
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("Owner insert failed"));

    await expect(
      service.transferBusinessOwner(tenantId, ownerId, trainerId),
    ).rejects.toThrow("Owner insert failed");

    expect(manager.query).toHaveBeenCalledTimes(5);
    expect(
      manager.query.mock.calls.some(
        ([sql]) => String(sql).includes("UPDATE courses"),
      ),
    ).toBe(false);
  });
});
