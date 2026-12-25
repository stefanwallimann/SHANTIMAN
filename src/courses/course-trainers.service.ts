import {
  ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { CoursesService } from './courses.service.js';
import { CourseResponsibilityService } from './course-responsibility.service.js';
import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';
import { removeTrainerAssignments } from './trainer-assignments.js';

export interface CourseTrainerView {
  userId: string;
  firstName: string;
  lastName: string;
  assignedAt: Date;
  isResponsible: boolean;
}

export type TrainerCandidate = Pick<
  CourseTrainerView, 'userId' | 'firstName' | 'lastName'
>;

@Injectable()
export class CourseTrainersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly coursesService: CoursesService,
    private readonly roleResolver: TenantRoleResolverService,
    private readonly responsibility: CourseResponsibilityService,
  ) {}

  async list(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<CourseTrainerView[]> {
    await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);

    return this.dataSource.query(
      `SELECT ct.user_id AS "userId", u."firstName", u."lastName",
              ct.assigned_at AS "assignedAt",
              c.responsible_trainer_id = ct.user_id AS "isResponsible"
       FROM course_trainers ct
       INNER JOIN courses c
         ON c.tenant_id = ct.tenant_id AND c.id = ct.course_id
       INNER JOIN users u ON u.id = ct.user_id
       WHERE ct.tenant_id = $1 AND ct.course_id = $2
       ORDER BY u."lastName", u."firstName"`,
      [tenantId, courseId],
    );
  }

  /** Owners and staff who are not yet trainers of the course. */
  async listCandidates(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<TrainerCandidate[]> {
    await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);

    return this.dataSource.query(
      `SELECT u.id AS "userId", u."firstName", u."lastName"
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id
       WHERE tu.tenant_id = $1
         AND u."isActive"
         AND EXISTS (
           SELECT 1 FROM tenant_user_roles tur
           INNER JOIN roles r ON r.id = tur.role_id
           WHERE tur.tenant_id = tu.tenant_id AND tur.user_id = tu.user_id
             AND r.is_system_role = true
             AND r.name IN ('BUSINESS_OWNER', 'STAFF_MEMBER')
         )
         AND NOT EXISTS (
           SELECT 1 FROM course_trainers ct
           WHERE ct.tenant_id = tu.tenant_id AND ct.user_id = tu.user_id
             AND ct.course_id = $2
         )
       ORDER BY u."lastName", u."firstName"`,
      [tenantId, courseId],
    );
  }

  async add(
    tenantId: string, courseId: string, actorId: string, userId: string,
  ): Promise<CourseTrainerView[]> {
    await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);

    const { roles } = await this.roleResolver.resolve(tenantId, userId);

    if (!roles.includes('STAFF_MEMBER') && !roles.includes('BUSINESS_OWNER')) {
      throw new ForbiddenException('Course trainer must be STAFF_MEMBER');
    }

    await this.dataSource.createQueryBuilder()
      .insert()
      .into(CourseTrainer)
      .values({ tenantId, courseId, userId, assignedByUserId: actorId })
      .orIgnore()
      .execute();

    return this.list(tenantId, courseId, actorId);
  }

  async remove(
    tenantId: string, courseId: string, actorId: string, userId: string,
  ): Promise<void> {
    const { roles } = await this.roleResolver.resolve(tenantId, actorId);

    await this.dataSource.transaction(async (manager) => {
      const course = await manager.getRepository(Course)
        .createQueryBuilder('course')
        .setLock('pessimistic_write')
        .where('course.tenantId = :tenantId', { tenantId })
        .andWhere('course.id = :courseId', { courseId })
        .getOne();

      if (!course) throw new NotFoundException('Course not found');

      const permitted = roles.includes('BUSINESS_OWNER') ||
        (roles.includes('STAFF_MEMBER') &&
          course.responsibleTrainerId === actorId);

      if (!permitted) {
        throw new ForbiddenException('Trainer removal not permitted');
      }

      if (course.responsibleTrainerId === userId) {
        throw new ConflictException('Transfer course responsibility first');
      }

      const removed = await removeTrainerAssignments(
        manager, tenantId, userId, courseId,
      );

      if (removed !== 1) {
        throw new NotFoundException('Course trainer not found');
      }
    });
  }

  async transferResponsibility(
    tenantId: string, courseId: string, actorId: string, userId: string,
  ): Promise<void> {
    await this.responsibility.transferCourseResponsibility(
      tenantId, courseId, actorId, userId,
    );
  }
}
