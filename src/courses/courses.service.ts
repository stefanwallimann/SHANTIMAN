import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';

import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { assertCourseStatusTransition, CourseStatus } from './course-status.rules.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';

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

  async findAll(tenantId: string): Promise<Course[]> {
    return this.courses.find({
      where: { tenantId },
      order: { createdAt: "DESC" },
    });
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

  async canViewDraftLessons(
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

    return this.courses.save(course);
  }

  async changeStatus(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    nextStatus: CourseStatus,
  ): Promise<Course> {
    const course = await this.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    assertCourseStatusTransition(
      course.status as CourseStatus,
      nextStatus,
    );

    course.status = nextStatus;
    return this.courses.save(course);
  }
}
