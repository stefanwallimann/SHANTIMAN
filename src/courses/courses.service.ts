import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, Not } from 'typeorm';

import { Course } from './entities/course.entity.js';
import { CourseEnrollment } from './entities/course-enrollment.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { assertCourseStatusTransition, CourseStatus } from './course-status.rules.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import {
  notifyCourseClosed,
  notifyCourseLocationChanged,
} from '../notifications/course-notifications.js';

/** Remarks are internal to BUSINESS_OWNER and STAFF_MEMBER. */
function withoutRemarks(course: Course): Course {
  return { ...course, remarks: null };
}

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    private readonly roleResolver: TenantRoleResolverService,
    private readonly dataSource: DataSource,
  ) {}

  async assertCanCreateCourse(
    tenantId: string,
    actorUserId: string,
  ): Promise<void> {
    const access = await this.roleResolver.resolve(
      tenantId,
      actorUserId,
    );

    if (access.roles.includes("BUSINESS_OWNER")) {
      return;
    }

    if (
      access.roles.includes("STAFF_MEMBER") &&
      access.permissions.includes("courses.manage_studio")
    ) {
      return;
    }

    throw new ForbiddenException("Course creation not permitted");
  }

  async create(
    tenantId: string,
    actorUserId: string,
    dto: CreateCourseDto,
  ): Promise<Course> {
    await this.assertCanCreateCourse(tenantId, actorUserId);

    return this.dataSource.transaction(async (manager) => {
      const course = manager.create(Course, {
        ...dto,
        tenantId,
        originalCreatorId: actorUserId,
        responsibleTrainerId: actorUserId,
        status: "DRAFT",
        lessonCheckinEnabled: dto.lessonCheckinEnabled ?? false,
        price: dto.price ?? 0,
      });

      const saved = await manager.save(Course, course);

      await manager.insert(CourseTrainer, {
        tenantId,
        courseId: saved.id,
        userId: actorUserId,
        assignedByUserId: actorUserId,
      });

      return saved;
    });
  }

  async findAll(tenantId: string, actorUserId: string): Promise<Course[]> {
    const canViewDrafts = await this.canViewDrafts(tenantId, actorUserId);

    const courses = await this.courses.find({
      where: {
        tenantId,
        ...(canViewDrafts ? {} : { status: Not("DRAFT") }),
      },
      order: { createdAt: "DESC" },
    });

    return canViewDrafts ? courses : courses.map(withoutRemarks);
  }

  /** Courses the user may manage, see assertCanManageCourse. */
  async findManaged(
    tenantId: string,
    actorUserId: string,
  ): Promise<Array<Course & { isResponsible: boolean }>> {
    const { roles, permissions } = await this.roleResolver.resolve(
      tenantId, actorUserId,
    );
    const isStaff = roles.includes("STAFF_MEMBER");
    const managesAll = roles.includes("BUSINESS_OWNER") ||
      (isStaff && permissions.includes("courses.manage_studio"));

    if (!managesAll && !isStaff) return [];

    const assigned: Array<{ id: string }> = managesAll
      ? []
      : await this.dataSource.query(
        `SELECT course_id AS id FROM course_trainers
         WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, actorUserId],
      );
    const courses = await this.courses.find({
      where: managesAll ? { tenantId } : [
        { tenantId, responsibleTrainerId: actorUserId },
        { tenantId, id: In(assigned.map(({ id }) => id)) },
      ],
      order: { createdAt: "DESC" },
    });

    return courses.map(course => ({
      ...course,
      isResponsible: course.responsibleTrainerId === actorUserId,
    }));
  }

  async findOne(tenantId: string, courseId: string): Promise<Course> {
    const course = await this.courses.findOne({
      where: { tenantId, id: courseId },
    });

    if (!course) {
      throw new NotFoundException("Course not found");
    }

    return course;
  }

  async findVisible(
    tenantId: string,
    courseId: string,
    actorUserId: string,
  ): Promise<Course> {
    const course = await this.findOne(tenantId, courseId);

    if (await this.canViewDrafts(tenantId, actorUserId)) return course;

    if (course.status === "DRAFT") {
      throw new NotFoundException("Course not found");
    }

    return withoutRemarks(course);
  }

  async canViewDrafts(
    tenantId: string,
    actorUserId: string,
  ): Promise<boolean> {
    const { roles } = await this.roleResolver.resolve(tenantId, actorUserId);

    return roles.includes("BUSINESS_OWNER") || roles.includes("STAFF_MEMBER");
  }

  async assertCanManageCourse(
    tenantId: string,
    courseId: string,
    actorUserId: string,
  ): Promise<Course> {
    const course = await this.findOne(tenantId, courseId);
    const access = await this.roleResolver.resolve(tenantId, actorUserId);

    if (access.roles.includes("BUSINESS_OWNER")) {
      return course;
    }

    const isStaff = access.roles.includes("STAFF_MEMBER");

    if (!isStaff) {
      throw new ForbiddenException("Course management not permitted");
    }

    if (access.permissions.includes("courses.manage_studio")) {
      return course;
    }

    if (course.responsibleTrainerId === actorUserId) {
      return course;
    }

    const assigned = await this.dataSource.query(
      `SELECT 1 FROM course_trainers
       WHERE tenant_id = $1 AND course_id = $2 AND user_id = $3
       LIMIT 1`,
      [tenantId, courseId, actorUserId],
    );

    if (assigned.length === 1) {
      return course;
    }

    throw new ForbiddenException("Course management not permitted");
  }

  async update(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    dto: UpdateCourseDto,
  ): Promise<Course> {
    const course = await this.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const previousLocation = course.defaultLocation;
    const allowed: (keyof UpdateCourseDto)[] = [
      "title",
      "description",
      "remarks",
      "defaultLocation",
      "defaultDurationMinutes",
      "defaultCapacity",
      "minimumParticipants",
      "registrationDeadlineMinutes",
      "cancellationDeadlineMinutes",
      "lessonCheckinEnabled",
      "price",
    ];

    for (const key of allowed) {
      if (dto[key] !== undefined) {
        (course as unknown as Record<string, unknown>)[key] = dto[key];
      }
    }

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(Course, course);
      if (saved.defaultLocation !== previousLocation) {
        await notifyCourseLocationChanged(manager, saved, actorUserId);
      }

      return saved;
    });
  }

  async changeStatus(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    nextStatus: CourseStatus,
  ): Promise<Course> {
    await this.assertCanManageCourse(tenantId, courseId, actorUserId);

    return this.dataSource.transaction(async (manager) => {
      const course = await manager.getRepository(Course)
        .createQueryBuilder("course")
        .setLock("pessimistic_write")
        .where("course.tenantId = :tenantId", { tenantId })
        .andWhere("course.id = :courseId", { courseId })
        .getOne();

      if (!course) throw new NotFoundException("Course not found");

      assertCourseStatusTransition(
        course.status as CourseStatus,
        nextStatus,
      );

      course.status = nextStatus;
      const saved = await manager.save(Course, course);

      if (nextStatus === "CANCELLED" || nextStatus === "ARCHIVED") {
        const enrollments = manager.getRepository(CourseEnrollment);
        const now = new Date();

        const close = async (
          status: string, values: Partial<CourseEnrollment>,
        ) => {
          const result = await enrollments.createQueryBuilder()
            .update(CourseEnrollment)
            .set(values)
            .where({ tenantId, courseId, status })
            .returning("user_id")
            .execute();
          return (result.raw as Array<{ user_id: string | null }>)
            .map(row => row.user_id);
        };

        const applicants = await close("PENDING", {
          status: "REJECTED",
          decidedAt: now,
          decidedByUserId: actorUserId,
          decisionReason: nextStatus === "CANCELLED"
            ? "Course cancelled"
            : "Course archived",
        });
        const participants = await close("APPROVED", {
          status: "ENDED", endedAt: now, endedByUserId: actorUserId,
        });
        await notifyCourseClosed(
          manager, saved, nextStatus, applicants, participants, actorUserId,
        );
      }

      return saved;
    });
  }
}
