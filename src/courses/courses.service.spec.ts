import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Repository, DataSource, In, Not } from 'typeorm';

import { CoursesService } from './courses.service.js';
import { Course } from './entities/course.entity.js';
import * as notifications from '../notifications/course-notifications.js';

vi.mock('../notifications/course-notifications.js');
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';

describe('CoursesService', () => {
  const tenantId = 'tenant-1';
  const actorId = 'user-1';

  let service: CoursesService;
  let resolver: { resolve: ReturnType<typeof vi.fn> };
  let repository: { find: ReturnType<typeof vi.fn>; findOne: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let dataSource: { transaction: ReturnType<typeof vi.fn>; query: ReturnType<typeof vi.fn> };
  let manager: { create: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn>; insert: ReturnType<typeof vi.fn>; getRepository: ReturnType<typeof vi.fn> };
  let enrollments: { close: ReturnType<typeof vi.fn>; createQueryBuilder: () => unknown };

  beforeEach(() => {
    resolver = { resolve: vi.fn() };
    repository = { find: vi.fn(), findOne: vi.fn(), save: vi.fn(async course => course) };
    dataSource = {
      transaction: vi.fn(async callback => callback(manager)),
      query: vi.fn(),
    };
    manager = {
      create: vi.fn((_entity, values) => values),
      save: vi.fn(async (_entity, values) => ({ ...values, id: "course-1" })),
      insert: vi.fn().mockResolvedValue({}),
      getRepository: vi.fn(entity => entity === Course
        ? { createQueryBuilder: () => lockedCourse }
        : enrollments),
    };
    vi.clearAllMocks();
    enrollments = {
      close: vi.fn(({ status }) => [{ user_id: `${status}-user` }]),
      createQueryBuilder: () => {
        let values: unknown; let criteria: unknown;
        const query: any = {
          update: () => query,
          set: (value: unknown) => { values = value; return query; },
          where: (value: unknown) => { criteria = value; return query; },
          returning: () => query,
          execute: async () => ({ raw: enrollments.close(criteria, values) }),
        };
        return query;
      },
    };
    const lockedCourse: any = { getOne: () => repository.findOne() };
    for (const method of ["setLock", "where", "andWhere"]) {
      lockedCourse[method] = () => lockedCourse;
    }

    service = new CoursesService(
      repository as unknown as Repository<Course>,
      resolver as unknown as TenantRoleResolverService,
      dataSource as unknown as DataSource,
    );
  });

  it.each([
    ['BUSINESS_OWNER', true],
    ['STAFF_MEMBER', true],
    ['MEMBER', false],
    ['GUEST_MEMBER', false],
  ])('%s may view drafts: %s', async (role, expected) => {
    resolver.resolve.mockResolvedValue({ roles: [role], permissions: [] });

    expect(await service.canViewDrafts(tenantId, actorId)).toBe(expected);
  });

  it('allows BUSINESS_OWNER to create courses', async () => {
    resolver.resolve.mockResolvedValue({
      roles: ['BUSINESS_OWNER'],
      permissions: [],
    });

    await expect(
      service.assertCanCreateCourse(tenantId, actorId),
    ).resolves.toBeUndefined();
  });

  it('allows STAFF_MEMBER with courses.manage_studio', async () => {
    resolver.resolve.mockResolvedValue({
      roles: ['STAFF_MEMBER'],
      permissions: ['courses.manage_studio'],
    });

    await expect(
      service.assertCanCreateCourse(tenantId, actorId),
    ).resolves.toBeUndefined();
  });

  it('rejects unauthorized course creation', async () => {
    resolver.resolve.mockResolvedValue({
      roles: ['MEMBER'],
      permissions: [],
    });

    await expect(
      service.assertCanCreateCourse(tenantId, actorId),
    ).rejects.toThrow('Course creation not permitted');
  });

  it("creates course with server-controlled fields", async () => {
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    const result = await service.create(tenantId, actorId, {
      title: "Yoga", defaultDurationMinutes: 60, defaultCapacity: 12,
    });

    expect(result.tenantId).toBe(tenantId);
    expect(result.originalCreatorId).toBe(actorId);
    expect(result.responsibleTrainerId).toBe(actorId);
    expect(result.status).toBe("DRAFT");
  });

  it("creates CourseTrainer assignment", async () => {
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    await service.create(tenantId, actorId, {
      title: "Yoga", defaultDurationMinutes: 60, defaultCapacity: 12,
    });

    expect(manager.insert).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId, courseId: "course-1", userId: actorId,
      }),
    );
  });

  it("aborts when CourseTrainer insert fails", async () => {
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });
    manager.insert.mockRejectedValue(new Error("Trainer insert failed"));

    await expect(
      service.create(tenantId, actorId, {
        title: "Yoga", defaultDurationMinutes: 60, defaultCapacity: 12,
      }),
    ).rejects.toThrow("Trainer insert failed");
  });

  it("lists only tenant courses", async () => {
    repository.find.mockResolvedValue([]);

    resolver.resolve.mockResolvedValue({ roles: ["BUSINESS_OWNER"], permissions: [] });
    await service.findAll(tenantId, actorId);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId },
      }),
    );
  });

  it("reads course using tenant and course id", async () => {
    repository.findOne.mockResolvedValue({ id: "course-1", tenantId });

    await service.findOne(tenantId, "course-1");

    expect(repository.findOne).toHaveBeenCalledWith({
      where: { tenantId, id: "course-1" },
    });
  });

  it("rejects missing or foreign course", async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.findOne(tenantId, "foreign-course"),
    ).rejects.toThrow("Course not found");
  });

  it("owner manages course", async () => {
    repository.findOne.mockResolvedValue({ id: "course-1", tenantId });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    await expect(
      service.assertCanManageCourse(tenantId, "course-1", actorId),
    ).resolves.toBeDefined();
  });

  it("delegated staff manages course", async () => {
    repository.findOne.mockResolvedValue({ id: "course-1", tenantId });
    resolver.resolve.mockResolvedValue({
      roles: ["STAFF_MEMBER"], permissions: ["courses.manage_studio"],
    });

    await expect(
      service.assertCanManageCourse(tenantId, "course-1", actorId),
    ).resolves.toBeDefined();
  });

  it("responsible trainer manages course", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, responsibleTrainerId: actorId,
    });
    resolver.resolve.mockResolvedValue({
      roles: ["STAFF_MEMBER"], permissions: [],
    });

    await expect(
      service.assertCanManageCourse(tenantId, "course-1", actorId),
    ).resolves.toBeDefined();
  });

  it("assigned trainer manages course", async () => {
    repository.findOne.mockResolvedValue({ id: "course-1", tenantId });
    resolver.resolve.mockResolvedValue({
      roles: ["STAFF_MEMBER"], permissions: [],
    });
    dataSource.query.mockResolvedValue([{ "?column?": 1 }]);

    await expect(
      service.assertCanManageCourse(tenantId, "course-1", actorId),
    ).resolves.toBeDefined();
  });

  it("member cannot manage course", async () => {
    repository.findOne.mockResolvedValue({ id: "course-1", tenantId });
    resolver.resolve.mockResolvedValue({
      roles: ["MEMBER"], permissions: [],
    });

    await expect(
      service.assertCanManageCourse(tenantId, "course-1", actorId),
    ).rejects.toThrow("Course management not permitted");
  });

  it("updates allowed course fields", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, title: "Old",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    const result = await service.update(
      tenantId, "course-1", actorId, { title: "New" },
    );

    expect(result.title).toBe("New");
    expect(manager.save).toHaveBeenCalled();
    expect(notifications.notifyCourseLocationChanged).not.toHaveBeenCalled();
  });

  it("reports a new default location", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, defaultLocation: "Studio 1",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    await service.update(
      tenantId, "course-1", actorId, { defaultLocation: "Studio 2" },
    );

    expect(notifications.notifyCourseLocationChanged).toHaveBeenCalledWith(
      manager, expect.objectContaining({ defaultLocation: "Studio 2" }), actorId,
    );
  });

  it("protects server-controlled course fields", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId,
      originalCreatorId: "creator-1",
      responsibleTrainerId: "trainer-1",
      status: "DRAFT",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    const result = await service.update(
      tenantId, "course-1", actorId,
      {
        title: "Updated",
        originalCreatorId: "attacker",
        responsibleTrainerId: "attacker",
        status: "PUBLISHED",
      } as any,
    );

    expect(result.originalCreatorId).toBe("creator-1");
    expect(result.responsibleTrainerId).toBe("trainer-1");
    expect(result.status).toBe("DRAFT");
  });

  it("rejects unauthorized course update", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId,
    });
    resolver.resolve.mockResolvedValue({
      roles: ["MEMBER"], permissions: [],
    });

    await expect(
      service.update(tenantId, "course-1", actorId, { title: "No" }),
    ).rejects.toThrow("Course management not permitted");

    expect(manager.save).not.toHaveBeenCalled();
  });

  it("publishes draft course", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, status: "DRAFT",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    const result = await service.changeStatus(
      tenantId, "course-1", actorId, "PUBLISHED",
    );

    expect(result.status).toBe("PUBLISHED");
    expect(manager.save).toHaveBeenCalled();
    expect(enrollments.close).not.toHaveBeenCalled();
  });

  it.each([
    ["CANCELLED", "Course cancelled"],
    ["ARCHIVED", "Course archived"],
  ] as const)("closes enrollments when course becomes %s", async (status, reason) => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, status: "PUBLISHED",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    await service.changeStatus(tenantId, "course-1", actorId, status);

    expect(enrollments.close).toHaveBeenCalledWith(
      { tenantId, courseId: "course-1", status: "PENDING" },
      expect.objectContaining({ status: "REJECTED", decisionReason: reason }),
    );
    expect(enrollments.close).toHaveBeenCalledWith(
      { tenantId, courseId: "course-1", status: "APPROVED" },
      expect.objectContaining({ status: "ENDED", endedByUserId: actorId }),
    );
    expect(notifications.notifyCourseClosed).toHaveBeenCalledWith(
      manager, expect.objectContaining({ id: "course-1" }), status,
      ["PENDING-user"], ["APPROVED-user"], actorId,
    );
  });

  it.each([
    ["BUSINESS_OWNER", "intern"],
    ["STAFF_MEMBER", "intern"],
    ["MEMBER", null],
    ["GUEST_MEMBER", null],
  ])("remarks for %s: %s", async (role, remarks) => {
    const course = { id: "course-1", status: "PUBLISHED", remarks: "intern" };
    repository.find.mockResolvedValue([course]);
    repository.findOne.mockResolvedValue(course);
    resolver.resolve.mockResolvedValue({ roles: [role], permissions: [] });

    const [listed] = await service.findAll(tenantId, actorId);
    const single = await service.findVisible(tenantId, "course-1", actorId);

    expect(listed.remarks).toBe(remarks);
    expect(single.remarks).toBe(remarks);
  });

  describe("managed courses", () => {
    const own = { id: "c1", responsibleTrainerId: actorId };
    const other = { id: "c2", responsibleTrainerId: "lead" };

    it("limits a trainer to responsible and assigned courses", async () => {
      resolver.resolve.mockResolvedValue({ roles: ["STAFF_MEMBER"], permissions: [] });
      dataSource.query.mockResolvedValue([{ id: "c2" }]);
      repository.find.mockResolvedValue([own, other]);

      expect(await service.findManaged(tenantId, actorId)).toEqual([
        { ...own, isResponsible: true }, { ...other, isResponsible: false },
      ]);
      expect(repository.find).toHaveBeenCalledWith(expect.objectContaining({
        where: [
          { tenantId, responsibleTrainerId: actorId },
          { tenantId, id: In(["c2"]) },
        ],
      }));
    });

    it.each([
      [["BUSINESS_OWNER"], []],
      [["STAFF_MEMBER"], ["courses.manage_studio"]],
    ])("shows all courses to %s with %s", async (roles, permissions) => {
      resolver.resolve.mockResolvedValue({ roles, permissions });
      repository.find.mockResolvedValue([other]);
      await service.findManaged(tenantId, actorId);
      expect(repository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId } }),
      );
    });

    it("is empty for a MEMBER", async () => {
      resolver.resolve.mockResolvedValue({
        roles: ["MEMBER"], permissions: ["courses.manage_studio"],
      });
      expect(await service.findManaged(tenantId, actorId)).toEqual([]);
      expect(repository.find).not.toHaveBeenCalled();
    });
  });

  it("hides draft courses from members", async () => {
    resolver.resolve.mockResolvedValue({ roles: ["MEMBER"], permissions: [] });
    repository.find.mockResolvedValue([]);
    repository.findOne.mockResolvedValue({ id: "course-1", status: "DRAFT" });

    await service.findAll(tenantId, actorId);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenantId, status: Not("DRAFT") } }),
    );
    await expect(service.findVisible(tenantId, "course-1", actorId))
      .rejects.toThrow("Course not found");
  });

  it("rejects invalid course status transition", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, status: "DRAFT",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["BUSINESS_OWNER"], permissions: [],
    });

    await expect(
      service.changeStatus(
        tenantId, "course-1", actorId, "CANCELLED",
      ),
    ).rejects.toThrow("Invalid course status transition");

    expect(manager.save).not.toHaveBeenCalled();
  });

  it("rejects unauthorized course status change", async () => {
    repository.findOne.mockResolvedValue({
      id: "course-1", tenantId, status: "DRAFT",
    });
    resolver.resolve.mockResolvedValue({
      roles: ["MEMBER"], permissions: [],
    });

    await expect(
      service.changeStatus(
        tenantId, "course-1", actorId, "PUBLISHED",
      ),
    ).rejects.toThrow("Course management not permitted");

    expect(manager.save).not.toHaveBeenCalled();
  });
});
