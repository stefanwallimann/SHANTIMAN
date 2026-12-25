import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DataSource } from 'typeorm';
import { CourseResponsibilityService } from './course-responsibility.service.js';

describe('CourseResponsibilityService', () => {
  const tenantId = 'tenant-1';
  const courseId = 'course-1';
  const ownerId = 'owner-1';
  const trainerId = 'trainer-1';
  const secondaryId = 'owner-2';

  let service: CourseResponsibilityService;
  let manager: { query: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    manager = { query: vi.fn() };

    const dataSource = {
      transaction: vi.fn(async (callback) => callback(manager)),
    } as unknown as DataSource;

    service = new CourseResponsibilityService(dataSource);

    vi.spyOn(service, 'getPrimaryOwnerId').mockResolvedValue(ownerId);
    vi.spyOn(service, 'isBusinessOwner').mockImplementation(
      async (_tenant, userId) => userId === ownerId || userId === secondaryId,
    );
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

  it('allows the SECONDARY owner to transfer responsibility', async () => {
    await service.transferCourseResponsibility(
      tenantId, courseId, secondaryId, ownerId,
    );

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
      .mockResolvedValueOnce([[{ user_id: trainerId }], 1]);

    await service.removeStaffMemberFromStudio(
      tenantId, ownerId, trainerId,
    );

    expect(manager.query).toHaveBeenCalledTimes(7);
    const [customRoles, member] = manager.query.mock.calls.slice(5);
    expect(customRoles[0]).toContain("is_system_role = false");
    expect(customRoles[1]).toEqual([tenantId, trainerId]);
    expect(member[0]).toContain("name = 'MEMBER'");
    expect(member[1]).toEqual([tenantId, trainerId]);
  });

  describe("staff appointment", () => {
    let platformAdmin: boolean;

    beforeEach(() => {
      platformAdmin = false;
      vi.mocked(service.isStaffMember).mockResolvedValue(false);
      manager.query.mockImplementation(async (sql: string) =>
        sql.includes("SUPER_ADMIN") && !platformAdmin ? [] : [{ user_id: trainerId }]);
    });

    const inserts = () => manager.query.mock.calls.filter(
      ([sql]) => String(sql).includes("INSERT"),
    );

    it.each([ownerId, secondaryId])("%s may appoint a member", async (actor) => {
      await service.appointStaffMember(tenantId, actor, trainerId);
      expect(inserts()).toHaveLength(1);
      expect(inserts()[0][0]).toContain("name = 'STAFF_MEMBER'");
      expect(inserts()[0][1]).toEqual([tenantId, trainerId]);
    });

    it("rejects a non-owner", async () => {
      await expect(
        service.appointStaffMember(tenantId, trainerId, trainerId),
      ).rejects.toThrow("BUSINESS_OWNER required");
      expect(manager.query).not.toHaveBeenCalled();
    });

    it("rejects someone outside the studio", async () => {
      manager.query.mockResolvedValueOnce([]);
      await expect(
        service.appointStaffMember(tenantId, ownerId, trainerId),
      ).rejects.toThrow("Studio membership not found");
      expect(inserts()).toEqual([]);
    });

    it("rejects an owner as target", async () => {
      await expect(
        service.appointStaffMember(tenantId, ownerId, secondaryId),
      ).rejects.toThrow("BUSINESS_OWNER cannot be");
      expect(inserts()).toEqual([]);
    });

    it("rejects an existing STAFF_MEMBER", async () => {
      vi.mocked(service.isStaffMember).mockResolvedValue(true);
      await expect(
        service.appointStaffMember(tenantId, ownerId, trainerId),
      ).rejects.toThrow("already STAFF_MEMBER");
      expect(inserts()).toEqual([]);
    });

    it("rejects a SUPER_ADMIN", async () => {
      platformAdmin = true;
      await expect(
        service.appointStaffMember(tenantId, ownerId, trainerId),
      ).rejects.toThrow("SUPER_ADMIN");
      expect(inserts()).toEqual([]);
    });
  });

  it("staff removal fails when no role assignment was deleted", async () => {
    manager.query.mockResolvedValueOnce([{ user_id: trainerId }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([[], 0]);

    await expect(
      service.removeStaffMemberFromStudio(tenantId, ownerId, trainerId),
    ).rejects.toThrow("STAFF_MEMBER removal failed");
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

  it("staff removal rejects the SECONDARY owner as target", async () => {
    await expect(
      service.removeStaffMemberFromStudio(tenantId, ownerId, secondaryId),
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

  describe("owner ranks", () => {
    const owner = (userId: string, rank: "PRIMARY" | "SECONDARY") =>
      ({ userId, firstName: "A", lastName: "B", rank });
    const both = [owner(ownerId, "PRIMARY"), owner(secondaryId, "SECONDARY")];
    let owners: ReturnType<typeof owner>[];

    beforeEach(() => {
      owners = both;
      vi.spyOn(service, "findOwners").mockImplementation(async () => owners);
    });

    let platformAdmin: boolean;

    beforeEach(() => {
      platformAdmin = false;
      manager.query.mockImplementation(async (sql: string) =>
        sql.includes("SUPER_ADMIN") && !platformAdmin ? [] : [{ id: "row" }]);
    });

    const writes = () => manager.query.mock.calls.filter(
      ([sql]) => /^\s*(UPDATE|INSERT|DELETE)/.test(String(sql)),
    );

    it("swaps PRIMARY and SECONDARY and moves the courses", async () => {
      await service.transferPrimaryOwner(tenantId, ownerId, secondaryId);

      expect(writes().map(([, params]) => params)).toEqual([
        [null, tenantId, ownerId],
        ["PRIMARY", tenantId, secondaryId],
        ["SECONDARY", tenantId, ownerId],
        [secondaryId, tenantId, ownerId],
      ]);
    });

    it("hands PRIMARY over to the SECONDARY only", async () => {
      await expect(
        service.transferPrimaryOwner(tenantId, ownerId, trainerId),
      ).rejects.toThrow("SECONDARY");
      expect(writes()).toEqual([]);
    });

    it.each([
      ["transfer", () => service.transferPrimaryOwner(tenantId, secondaryId, ownerId)],
      ["appoint", () => service.appointSecondaryOwner(tenantId, secondaryId, trainerId)],
      ["remove", () => service.removeSecondaryOwner(tenantId, secondaryId)],
    ])("SECONDARY may not %s", async (_name, action) => {
      await expect(action()).rejects.toThrow("PRIMARY BUSINESS_OWNER required");
      expect(writes()).toEqual([]);
    });

    it("does not hand PRIMARY over to a SUPER_ADMIN", async () => {
      platformAdmin = true;
      await expect(
        service.transferPrimaryOwner(tenantId, ownerId, secondaryId),
      ).rejects.toThrow("SUPER_ADMIN");
      expect(writes()).toEqual([]);
    });

    it("does not appoint a SUPER_ADMIN", async () => {
      owners = [both[0]];
      platformAdmin = true;
      await expect(
        service.appointSecondaryOwner(tenantId, ownerId, trainerId),
      ).rejects.toThrow("SUPER_ADMIN");
      expect(writes()).toEqual([]);
    });

    it("rejects a third owner", async () => {
      await expect(
        service.appointSecondaryOwner(tenantId, ownerId, trainerId),
      ).rejects.toThrow("already has a SECONDARY");
    });

    it("appoints a studio member", async () => {
      owners = [both[0]];
      await service.appointSecondaryOwner(tenantId, ownerId, trainerId);
      expect(writes()).toHaveLength(1);
    });

    it("rejects someone outside the studio", async () => {
      owners = [both[0]];
      manager.query.mockResolvedValueOnce([{ id: tenantId }]).mockResolvedValueOnce([]);
      await expect(
        service.appointSecondaryOwner(tenantId, ownerId, trainerId),
      ).rejects.toThrow("Studio membership not found");
      expect(writes()).toEqual([]);
    });

    it("removes the SECONDARY and gives its courses to the PRIMARY", async () => {
      await service.removeSecondaryOwner(tenantId, ownerId);
      expect(writes().map(([, params]) => params)).toEqual([
        [ownerId, tenantId, secondaryId],
        [tenantId, secondaryId],
        [tenantId, secondaryId],
      ]);
      expect(writes()[2][0]).toContain("name = 'MEMBER'");
    });

    it("ends trainer assignments of a former SECONDARY who is not staff", async () => {
      vi.mocked(service.isStaffMember).mockResolvedValue(false);
      await service.removeSecondaryOwner(tenantId, ownerId);
      const trainer = writes().filter(([sql]) => String(sql).includes("_trainers"));
      expect(trainer.map(([, params]) => params)).toEqual([
        [tenantId, secondaryId, null], [tenantId, secondaryId, null],
      ]);
    });
  });
});
