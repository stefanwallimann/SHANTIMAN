import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { CoursesService } from '../courses/courses.service.js';

export interface LessonTrainerView {
  lessonId: string;
  userId: string;
  firstName: string;
  lastName: string;
}

/**
 * Planned trainers per lesson. They grant no rights of their own (F2.6):
 * rights come from the course assignment only.
 */
@Injectable()
export class LessonTrainersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly coursesService: CoursesService,
  ) {}

  /** Includes former trainers of lessons that already took place. */
  async list(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<LessonTrainerView[]> {
    await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);

    return this.dataSource.query(
      `SELECT lt.lesson_id AS "lessonId", lt.user_id AS "userId",
              u."firstName", u."lastName"
       FROM lesson_trainers lt
       INNER JOIN users u ON u.id = lt.user_id
       WHERE lt.tenant_id = $1 AND lt.course_id = $2
       ORDER BY u."lastName", u."firstName"`,
      [tenantId, courseId],
    );
  }

  /** Sets the same trainers for all given lessons. */
  async replace(
    tenantId: string,
    courseId: string,
    actorId: string,
    lessonIds: string[],
    userIds: string[],
  ): Promise<void> {
    await this.coursesService.assertCanManageCourse(tenantId, courseId, actorId);

    await this.dataSource.transaction(async (manager) => {
      const lessons: Array<{ status: string }> = await manager.query(
        `SELECT status FROM lessons
         WHERE tenant_id = $1 AND course_id = $2 AND id = ANY($3::uuid[])
         ORDER BY id
         FOR UPDATE`,
        [tenantId, courseId, lessonIds],
      );

      if (lessons.length !== lessonIds.length) {
        throw new NotFoundException('Lesson not found');
      }
      if (lessons.some(({ status }) => status === 'COMPLETED')) {
        throw new ConflictException('Completed lesson cannot be changed');
      }

      const trainers: unknown[] = await manager.query(
        `SELECT user_id FROM course_trainers
         WHERE tenant_id = $1 AND course_id = $2 AND user_id = ANY($3::uuid[])
         FOR SHARE`,
        [tenantId, courseId, userIds],
      );

      if (trainers.length !== userIds.length) {
        throw new BadRequestException('Lesson trainer must be a course trainer');
      }

      await manager.query(
        `DELETE FROM lesson_trainers
         WHERE tenant_id = $1 AND course_id = $2 AND lesson_id = ANY($3::uuid[])`,
        [tenantId, courseId, lessonIds],
      );
      await manager.query(
        `INSERT INTO lesson_trainers
           (tenant_id, course_id, lesson_id, user_id, assigned_by_user_id)
         SELECT $1, $2, l.id, u.id, $5
         FROM unnest($3::uuid[]) AS l(id)
         CROSS JOIN unnest($4::uuid[]) AS u(id)`,
        [tenantId, courseId, lessonIds, userIds, actorId],
      );
    });
  }

  /** New lessons start with the responsible trainer, if assigned to the course. */
  async assignDefault(
    manager: EntityManager,
    tenantId: string,
    courseId: string,
    lessonIds: string[],
    actorId: string,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO lesson_trainers
         (tenant_id, course_id, lesson_id, user_id, assigned_by_user_id)
       SELECT ct.tenant_id, ct.course_id, l.id, ct.user_id, $4
       FROM courses c
       INNER JOIN course_trainers ct
         ON ct.tenant_id = c.tenant_id AND ct.course_id = c.id
        AND ct.user_id = c.responsible_trainer_id
       CROSS JOIN unnest($3::uuid[]) AS l(id)
       WHERE c.tenant_id = $1 AND c.id = $2
       FOR SHARE OF ct`,
      [tenantId, courseId, lessonIds, actorId],
    );
  }
}
