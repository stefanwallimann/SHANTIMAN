import { describe, it, expect, vi } from 'vitest';
import { In } from 'typeorm';
import { CourseEnrollmentService } from './course-enrollment.service.js';

function setup(
  roles: string[], responsibleTrainerId = 'trainer', manages = false,
) {
  const resolver = {
    resolve: vi.fn().mockResolvedValue({ roles, permissions: [] }),
  };
  const courses = {
    findOne: vi.fn().mockResolvedValue({ responsibleTrainerId }),
    assertCanManageCourse: manages
      ? vi.fn()
      : vi.fn().mockRejectedValue(new Error('Course management not permitted')),
  };
  const service = new CourseEnrollmentService(
    {} as any, courses as any, resolver as any, {} as any,
  );
  return service;
}

describe('CourseEnrollment permissions', () => {
  it('allows MEMBER request', async () => {
    await expect(setup(['MEMBER']).assertCanRequest('t', 'u'))
      .resolves.toBeUndefined();
  });

  it('rejects non-MEMBER request', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanRequest('t', 'u'))
      .rejects.toThrow('MEMBER access required');
  });

  it('allows BUSINESS_OWNER decision', async () => {
    await expect(setup(['BUSINESS_OWNER']).assertCanDecide('t', 'c', 'owner'))
      .resolves.toBeUndefined();
  });

  it('allows responsible STAFF_MEMBER decision', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanDecide('t', 'c', 'trainer'))
      .resolves.toBeUndefined();
  });

  it('rejects unrelated STAFF_MEMBER decision', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanDecide('t', 'c', 'other'))
      .rejects.toThrow('Enrollment decision not permitted');
  });
  it("lists participants for BUSINESS_OWNER with tenant and course filter", async () => {
    const service = setup(["BUSINESS_OWNER"]);
    const find = vi.fn().mockResolvedValue([
      { id: "enrollment-1", userId: "u1" },
      { id: "enrollment-2", userId: null },
    ]);
    (service as any).enrollments = { find };
    (service as any).dataSource = {
      getRepository: () => ({
        find: async () => [
          { id: "u1", userId: "u1", firstName: "Mia", lastName: "Muster" },
        ],
      }),
    };
    const result = await service.listCourseParticipants("t", "c", "owner");
    expect(result).toMatchObject([
      { id: "enrollment-1", firstName: "Mia", lastName: "Muster", isStudioMember: true },
      { id: "enrollment-2", firstName: null, lastName: null, isStudioMember: false },
    ]);
    expect(find).toHaveBeenCalledWith({
      where: { tenantId: "t", courseId: "c" },
      order: { requestedAt: "ASC" },
    });
  });

  it("lists participants for responsible STAFF_MEMBER", async () => {
    const service = setup(["STAFF_MEMBER"]);
    (service as any).enrollments = { find: vi.fn().mockResolvedValue([]) };
    await expect(service.listCourseParticipants("t", "c", "trainer")).resolves.toEqual([]);
  });

  it("shows other trainers only participants, no requests", async () => {
    const service = setup(["STAFF_MEMBER"], "lead", true);
    const find = vi.fn().mockResolvedValue([]);
    (service as any).enrollments = { find };
    await service.listCourseParticipants("t", "c", "trainer");
    expect(find).toHaveBeenCalledWith(expect.objectContaining({
      where: { tenantId: "t", courseId: "c", status: In(["APPROVED", "ENDED"]) },
    }));
    await expect(service.assertCanDecide("t", "c", "trainer"))
      .rejects.toThrow("Enrollment decision not permitted");
  });

  it.each([
    ["BUSINESS_OWNER", "owner", true],
    ["STAFF_MEMBER", "trainer", false],
  ])("lists candidates for %s, email: %s %s", async (role, actor, email) => {
    const service = setup([role]);
    const query = vi.fn().mockResolvedValue([]);
    (service as any).dataSource = { query };
    await service.listCandidates("t", "c", actor);
    expect(query.mock.calls[0][1]).toEqual(["t", "c", email]);
  });

  it("hides candidates from trainers who are not responsible", async () => {
    await expect(setup(["STAFF_MEMBER"]).listCandidates("t", "c", "other"))
      .rejects.toThrow("Enrollment decision not permitted");
  });

  it("rejects participant listing for MEMBER", async () => {
    const service = setup(["MEMBER"]);
    const find = vi.fn();
    (service as any).enrollments = { find };
    await expect(service.listCourseParticipants("t", "c", "member")).rejects.toThrow("Course management not permitted");
    expect(find).not.toHaveBeenCalled();
  });

});
