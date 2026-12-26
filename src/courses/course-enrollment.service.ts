import { Injectable, ForbiddenException, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager, In } from 'typeorm';

import { CourseEnrollment } from './entities/course-enrollment.entity.js';
import { Course } from './entities/course.entity.js';
import { User } from '../users/entities/user.entity.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { assertEnrollmentStatusTransition, EnrollmentStatus } from './course-enrollment-status.rules.js';
import { CoursesService } from './courses.service.js';
import { admitToStudio } from './studio-membership.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import {
  notifyCapacityReached,
  notifyEnrollmentApproved,
  notifyEnrollmentEnded,
  notifyEnrollmentRejected,
  notifyEnrollmentRequested,
} from '../notifications/course-notifications.js';

export type CourseParticipant = CourseEnrollment & {
  firstName: string | null;
  lastName: string | null;
  /** False for applicants who become a member only with the approval. */
  isStudioMember: boolean;
};

export interface EnrollmentCandidate {
  userId: string;
  firstName: string;
  lastName: string;
  email: string | null;
}

@Injectable()
export class CourseEnrollmentService {
  constructor(
    @InjectRepository(CourseEnrollment)
    private readonly enrollments: Repository<CourseEnrollment>,
    private readonly coursesService: CoursesService,
    private readonly roleResolver: TenantRoleResolverService,
    private readonly dataSource: DataSource,
  ) {}

  /** For members and for users who do not belong to the studio yet. */
  async assertCanRequest(tenantId: string, userId: string): Promise<void> {
    const access = await this.roleResolver.resolve(tenantId, userId);
    if (access.roles.length > 0 && !access.roles.includes('MEMBER')) {
      throw new ForbiddenException('MEMBER access required');
    }
  }

  async assertCanDecide(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<void> {
    if (!(await this.canDecide(tenantId, courseId, actorId))) {
      throw new ForbiddenException('Enrollment decision not permitted');
    }
  }

  private async canDecide(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<boolean> {
    const course = await this.coursesService.findOne(tenantId, courseId);
    const access = await this.roleResolver.resolve(tenantId, actorId);

    return access.roles.includes('BUSINESS_OWNER') ||
      (access.roles.includes('STAFF_MEMBER') &&
        course.responsibleTrainerId === actorId);
  }

  async requestEnrollment(
    tenantId: string,
    courseId: string,
    userId: string,
  ): Promise<CourseEnrollment> {
    await this.assertCanRequest(tenantId, userId);

    return this.dataSource.transaction(async (manager) => {
      const course = await manager.getRepository(Course)
        .createQueryBuilder('course')
        .setLock('pessimistic_write')
        .where('course.tenantId = :tenantId', { tenantId })
        .andWhere('course.id = :courseId', { courseId })
        .getOne();

      if (!course) throw new NotFoundException('Course not found');

      if (course.status !== 'PUBLISHED') {
        throw new BadRequestException('Course is not open for enrollment');
      }

      const repo = manager.getRepository(CourseEnrollment);

      const approved = await repo.count({
        where: { tenantId, courseId, status: 'APPROVED' },
      });

      if (approved >= course.defaultCapacity) {
        throw new ConflictException('Course capacity reached');
      }

      const existing = await repo.findOne({
        where: [
          { tenantId, courseId, userId, status: 'PENDING' },
          { tenantId, courseId, userId, status: 'APPROVED' },
        ],
      });

      if (existing) {
        throw new ConflictException('Active enrollment already exists');
      }

      const saved = await repo.save(repo.create({
        tenantId, courseId, userId, status: 'PENDING',
      }));
      await notifyEnrollmentRequested(manager, course, userId);

      return saved;
    });
  }

  async withdrawEnrollment(
    tenantId: string,
    enrollmentId: string,
    userId: string,
  ): Promise<CourseEnrollment> {
    await this.assertCanRequest(tenantId, userId);

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CourseEnrollment);

      const enrollment = await repo
        .createQueryBuilder('enrollment')
        .setLock('pessimistic_write')
        .where('enrollment.id = :enrollmentId', { enrollmentId })
        .andWhere('enrollment.tenantId = :tenantId', { tenantId })
        .andWhere('enrollment.userId = :userId', { userId })
        .getOne();

      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }

      assertEnrollmentStatusTransition(
        enrollment.status as EnrollmentStatus,
        'WITHDRAWN',
      );

      enrollment.status = 'WITHDRAWN';
      return repo.save(enrollment);
    });
  }

  async approveEnrollment(
    tenantId: string,
    enrollmentId: string,
    actorId: string,
  ): Promise<CourseEnrollment> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CourseEnrollment);

      const enrollment = await repo.findOne({
        where: { id: enrollmentId, tenantId },
      });

      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }

      await this.assertCanDecide(
        tenantId, enrollment.courseId, actorId,
      );

      const course = await manager.getRepository(Course)
        .createQueryBuilder('course')
        .setLock('pessimistic_write')
        .where('course.id = :courseId', {
          courseId: enrollment.courseId,
        })
        .andWhere('course.tenantId = :tenantId', { tenantId })
        .getOne();

      if (!course) throw new NotFoundException('Course not found');

      const locked = await repo.createQueryBuilder('enrollment')
        .setLock('pessimistic_write')
        .where('enrollment.id = :enrollmentId', { enrollmentId })
        .andWhere('enrollment.tenantId = :tenantId', { tenantId })
        .getOne();

      if (!locked) {
        throw new NotFoundException('Enrollment not found');
      }

      assertEnrollmentStatusTransition(
        locked.status as EnrollmentStatus, 'APPROVED',
      );

      if (course.status !== 'PUBLISHED') {
        throw new BadRequestException('Course is not open for enrollment');
      }

      const approved = await repo.count({
        where: {
          tenantId,
          courseId: locked.courseId,
          status: 'APPROVED',
        },
      });

      if (approved >= course.defaultCapacity) {
        throw new ConflictException('Course capacity reached');
      }

      locked.status = 'APPROVED';
      locked.decidedAt = new Date();
      locked.decidedByUserId = actorId;

      const saved = await repo.save(locked);
      if (locked.userId) {
        await admitToStudio(manager, tenantId, locked.userId);
      }
      await notifyEnrollmentApproved(manager, course, locked.userId, actorId);

      if (approved + 1 >= course.defaultCapacity) {
        await this.rejectPendingForCapacity(manager, course, actorId);
      }

      return saved;
    });
  }

  async rejectEnrollment(
    tenantId: string,
    enrollmentId: string,
    actorId: string,
    reason?: string,
  ): Promise<CourseEnrollment> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CourseEnrollment);

      const enrollment = await repo.createQueryBuilder('enrollment')
        .setLock('pessimistic_write')
        .where('enrollment.id = :enrollmentId', { enrollmentId })
        .andWhere('enrollment.tenantId = :tenantId', { tenantId })
        .getOne();

      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }

      await this.assertCanDecide(
        tenantId, enrollment.courseId, actorId,
      );

      assertEnrollmentStatusTransition(
        enrollment.status as EnrollmentStatus, 'REJECTED',
      );

      enrollment.status = 'REJECTED';
      enrollment.decidedAt = new Date();
      enrollment.decidedByUserId = actorId;
      enrollment.decisionReason = reason?.trim() || null;

      const saved = await repo.save(enrollment);
      await notifyEnrollmentRejected(
        manager,
        await this.coursesService.findOne(tenantId, enrollment.courseId),
        enrollment.userId, actorId, enrollment.decisionReason,
      );

      return saved;
    });
  }

  private async rejectPendingForCapacity(
    manager: EntityManager, course: Course, actorId: string,
  ): Promise<void> {
    const result = await manager.getRepository(CourseEnrollment)
      .createQueryBuilder()
      .update(CourseEnrollment)
      .set({
        status: 'REJECTED',
        decidedAt: new Date(),
        decidedByUserId: actorId,
        decisionReason: 'Course capacity reached',
      })
      .where("tenant_id = :tenantId", { tenantId: course.tenantId })
      .andWhere("course_id = :courseId", { courseId: course.id })
      .andWhere("status = :status", { status: 'PENDING' })
      .returning('user_id')
      .execute();
    const rejected = result.raw as Array<{ user_id: string | null }>;

    await notifyCapacityReached(
      manager, course, rejected.map(row => row.user_id), actorId,
    );
  }

  async addParticipant(
    tenantId: string,
    courseId: string,
    userId: string,
    actorId: string,
    allowOverbook = false,
  ): Promise<CourseEnrollment> {
    await this.assertCanDecide(tenantId, courseId, actorId);

    return this.dataSource.transaction(async (manager) => {
      const course = await manager.getRepository(Course)
        .createQueryBuilder('course')
        .setLock('pessimistic_write')
        .where('course.id = :courseId', { courseId })
        .andWhere('course.tenantId = :tenantId', { tenantId })
        .getOne();

      if (!course) throw new NotFoundException('Course not found');

      if (course.status === 'ARCHIVED' || course.status === 'CANCELLED') {
        throw new BadRequestException('Course is closed');
      }

      const membership = await manager.getRepository(TenantUser).findOne({
        where: { tenantId, userId, status: 'ACTIVE' },
        // Serializes with endStudioMembership.
        lock: { mode: 'pessimistic_read' },
      });

      if (membership === null) {
        throw new ForbiddenException('User is not a studio member');
      }

      const repo = manager.getRepository(CourseEnrollment);

      const existing = await repo.findOne({
        where: [
          { tenantId, courseId, userId, status: 'PENDING' },
          { tenantId, courseId, userId, status: 'APPROVED' },
        ],
      });

      if (existing) {
        throw new ConflictException('Active enrollment already exists');
      }

      const approved = await repo.count({
        where: { tenantId, courseId, status: 'APPROVED' },
      });

      if (approved >= course.defaultCapacity && !allowOverbook) {
        throw new ConflictException('Course capacity reached');
      }

      // Equal times tell a direct admission from an approved request.
      const now = new Date();
      const saved = await repo.save(repo.create({
        tenantId,
        courseId,
        userId,
        status: 'APPROVED',
        requestedAt: now,
        decidedAt: now,
        decidedByUserId: actorId,
      }));

      await notifyEnrollmentApproved(manager, course, userId, actorId);

      if (approved + 1 >= course.defaultCapacity) {
        await this.rejectPendingForCapacity(manager, course, actorId);
      }

      return saved;
    });
  }

  async endEnrollment(
    tenantId: string,
    enrollmentId: string,
    actorId: string,
  ): Promise<CourseEnrollment> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CourseEnrollment);

      const enrollment = await repo.createQueryBuilder('enrollment')
        .setLock('pessimistic_write')
        .where('enrollment.id = :enrollmentId', { enrollmentId })
        .andWhere('enrollment.tenantId = :tenantId', { tenantId })
        .getOne();

      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }

      await this.assertCanDecide(
        tenantId, enrollment.courseId, actorId,
      );

      assertEnrollmentStatusTransition(
        enrollment.status as EnrollmentStatus, 'ENDED',
      );

      enrollment.status = 'ENDED';
      enrollment.endedAt = new Date();
      enrollment.endedByUserId = actorId;

      const saved = await repo.save(enrollment);
      await notifyEnrollmentEnded(
        manager,
        await this.coursesService.findOne(tenantId, enrollment.courseId),
        enrollment.userId, actorId,
      );

      return saved;
    });
  }

  /**
   * Studio users without an active enrollment, for direct admission. Only
   * owners, who can read all users anyway, also get the email address.
   */
  async listCandidates(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<EnrollmentCandidate[]> {
    await this.assertCanDecide(tenantId, courseId, actorId);
    const { roles } = await this.roleResolver.resolve(tenantId, actorId);

    return this.dataSource.query(
      `SELECT u.id AS "userId", u."firstName", u."lastName",
              CASE WHEN $3::boolean THEN COALESCE(u.email, sp.email) END
                AS "email"
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id
       LEFT JOIN studio_persons sp
         ON sp.tenant_id = tu.tenant_id AND sp.user_id = tu.user_id
       WHERE tu.tenant_id = $1 AND tu.status = 'ACTIVE'
         AND u."isActive"
         AND NOT EXISTS (
           SELECT 1 FROM user_roles ur
           INNER JOIN roles r ON r.id = ur."rolesId"
           WHERE ur."usersId" = u.id AND r.name = 'SUPER_ADMIN'
         )
         AND NOT EXISTS (
           SELECT 1 FROM course_enrollments e
           WHERE e.tenant_id = tu.tenant_id AND e.course_id = $2
             AND e.user_id = u.id AND e.status IN ('PENDING', 'APPROVED')
         )
       ORDER BY u."lastName", u."firstName"`,
      [tenantId, courseId, roles.includes('BUSINESS_OWNER')],
    );
  }

  /**
   * Other trainers need the names to record attendance; requests and their
   * decisions are only for those who decide.
   */
  async listCourseParticipants(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<CourseParticipant[]> {
    const decides = await this.canDecide(tenantId, courseId, actorId);
    if (!decides) {
      await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);
    }
    const enrollments = await this.enrollments.find({
      where: {
        tenantId,
        courseId,
        ...(decides ? {} : { status: In(["APPROVED", "ENDED"]) }),
      },
      order: { requestedAt: "ASC" },
    });

    const userIds = [
      ...new Set(enrollments.flatMap(({ userId }) => userId ?? [])),
    ];

    if (userIds.length === 0) {
      return enrollments.map(
        enrollment => ({
          ...enrollment, firstName: null, lastName: null, isStudioMember: false,
        }),
      );
    }

    const users = await this.dataSource.getRepository(User).find({
      select: { id: true, firstName: true, lastName: true },
      where: { id: In(userIds) },
    });
    const byId = new Map(users.map(user => [user.id, user]));
    const memberships = await this.dataSource.getRepository(TenantUser).find({
      where: { tenantId, userId: In(userIds), status: 'ACTIVE' },
    });
    const members = new Set(memberships.map(({ userId }) => userId));

    return enrollments.map(enrollment => {
      const user = byId.get(enrollment.userId ?? '');

      return {
        ...enrollment,
        firstName: user?.firstName ?? null,
        lastName: user?.lastName ?? null,
        isStudioMember: members.has(enrollment.userId ?? ''),
      };
    });
  }

  async assertEnrollmentBelongsToCourse(
    tenantId: string,
    courseId: string,
    enrollmentId: string,
  ): Promise<void> {
    const enrollment = await this.enrollments.findOne({
      where: {
        id: enrollmentId,
        tenantId,
        courseId,
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }
  }

}
