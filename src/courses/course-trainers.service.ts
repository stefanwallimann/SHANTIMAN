import {
  ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { LessonTrainer } from '../lessons/entities/lesson-trainer.entity.js';
import { CoursesService } from './courses.service.js';
import { CourseResponsibilityService } from './course-responsibility.service.js';
import { Course } from './entities/course.entity.js';
import { CourseTrainer } from './entities/course-trainer.entity.js';

export interface CourseTrainerView {
  userId: string;
  firstName: string;
  lastName: string;
  assignedAt: Date;
  isResponsible: boolean;
}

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

      // lesson_trainers references course_trainers (RESTRICT).
      await manager.delete(LessonTrainer, { tenantId, courseId, userId });
      const result = await manager.delete(
        CourseTrainer, { tenantId, courseId, userId },
      );

      if (result.affected !== 1) {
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
