import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { LessonAttendanceService } from './lesson-attendance.service.js';

export interface LessonTrainerAttendanceView {
  userId: string;
  firstName: string;
  lastName: string;
  planned: boolean;
  present: boolean;
}

/**
 * Trainers who actually attended a lesson, separate from the planning in
 * lesson_trainers (F2.7). A row means "was present". Like the planning, it
 * grants no rights.
 */
@Injectable()
export class LessonTrainerAttendanceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly attendance: LessonAttendanceService,
  ) {}

  /** Course trainers, plus former ones who were planned or present. */
  async list(
    tenantId: string, courseId: string, lessonId: string, actorId: string,
  ): Promise<LessonTrainerAttendanceView[]> {
    await this.attendance.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );

    return this.dataSource.query(
      `SELECT u.id AS "userId", u."firstName", u."lastName",
              lt.user_id IS NOT NULL AS planned,
              a.user_id IS NOT NULL AS present
       FROM users u
       LEFT JOIN course_trainers ct
         ON ct.tenant_id = $1 AND ct.course_id = $2 AND ct.user_id = u.id
       LEFT JOIN lesson_trainers lt
         ON lt.tenant_id = $1 AND lt.lesson_id = $3 AND lt.user_id = u.id
       LEFT JOIN lesson_trainer_attendances a
         ON a.tenant_id = $1 AND a.lesson_id = $3 AND a.user_id = u.id
       WHERE ct.user_id IS NOT NULL
          OR lt.user_id IS NOT NULL
          OR a.user_id IS NOT NULL
       ORDER BY u."lastName", u."firstName"`,
      [tenantId, courseId, lessonId],
    );
  }

  async markPresent(
    tenantId: string, courseId: string, lessonId: string,
    userId: string, actorId: string,
  ): Promise<void> {
    await this.change(tenantId, courseId, lessonId, actorId, async manager => {
      const eligible: unknown[] = await manager.query(
        `SELECT 1 FROM course_trainers
         WHERE tenant_id = $1 AND course_id = $2 AND user_id = $4
         UNION
         SELECT 1 FROM lesson_trainers
         WHERE tenant_id = $1 AND lesson_id = $3 AND user_id = $4`,
        [tenantId, courseId, lessonId, userId],
      );
      if (eligible.length === 0) {
        throw new BadRequestException(
          'Person is neither course trainer nor planned for the lesson',
        );
      }

      await manager.query(
        `INSERT INTO lesson_trainer_attendances
           (tenant_id, lesson_id, user_id, recorded_by_user_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (tenant_id, lesson_id, user_id) DO NOTHING`,
        [tenantId, lessonId, userId, actorId],
      );
    });
  }

  async removePresence(
    tenantId: string, courseId: string, lessonId: string,
    userId: string, actorId: string,
  ): Promise<void> {
    await this.change(tenantId, courseId, lessonId, actorId, async manager => {
      await manager.query(
        `DELETE FROM lesson_trainer_attendances
         WHERE tenant_id = $1 AND lesson_id = $2 AND user_id = $3`,
        [tenantId, lessonId, userId],
      );
    });
  }

  /** Corrections stay possible after completion (F2.24). */
  private async change(
    tenantId: string, courseId: string, lessonId: string, actorId: string,
    action: (manager: EntityManager) => Promise<void>,
  ): Promise<void> {
    await this.attendance.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );

    await this.dataSource.transaction(async manager => {
      const [lesson]: Array<{ status: string }> = await manager.query(
        `SELECT status FROM lessons
         WHERE tenant_id = $1 AND course_id = $2 AND id = $3
         FOR SHARE`,
        [tenantId, courseId, lessonId],
      );
      if (!lesson) throw new NotFoundException('Lesson not found');
      if (!['SCHEDULED', 'COMPLETED'].includes(lesson.status)) {
        throw new ConflictException(
          'Trainer attendance requires a scheduled or completed lesson',
        );
      }

      await action(manager);
    });
  }
}
