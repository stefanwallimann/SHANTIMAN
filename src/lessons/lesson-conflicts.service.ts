import {
  BadRequestException, Injectable, NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { CoursesService } from '../courses/courses.service.js';
import { FindLessonConflictsDto } from './dto/find-lesson-conflicts.dto.js';
import {
  findLessonConflicts, LessonConflict, LessonSlot, ScheduledLesson, slotEnd,
} from './lesson-conflict.utils.js';
import { generateWeeklyLessonDates } from './lesson-recurrence.utils.js';

const TRAINERS = `COALESCE((
  SELECT json_agg(json_build_object(
    'userId', u.id, 'name', u."firstName" || ' ' || u."lastName"
  ) ORDER BY u."lastName", u."firstName")
  FROM lesson_trainers lt
  INNER JOIN users u ON u.id = lt.user_id
  WHERE lt.tenant_id = l.tenant_id AND lt.lesson_id = l.id
), '[]'::json)`;

const DURATION = `CASE WHEN l.status = 'COMPLETED'
  THEN l.completed_duration_minutes
  ELSE COALESCE(l.duration_override_minutes, c.default_duration_minutes) END`;

/** Lessons with the values that apply after course defaults. */
const LESSONS = `
  SELECT l.id, l.course_id AS "courseId", c.title AS "courseTitle",
         l.starts_at AS "startsAt",
         ${DURATION} AS "durationMinutes",
         CASE WHEN l.status = 'COMPLETED' THEN l.completed_location
           ELSE COALESCE(l.location_override, c.default_location) END AS "location",
         ${TRAINERS} AS "trainers"
  FROM lessons l
  INNER JOIN courses c ON c.tenant_id = l.tenant_id AND c.id = l.course_id
  WHERE l.tenant_id = $1`;

/** Warns before planning (F2.9); saving in spite of a conflict stays possible. */
@Injectable()
export class LessonConflictsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly coursesService: CoursesService,
  ) {}

  async find(
    tenantId: string,
    courseId: string,
    actorId: string,
    dto: FindLessonConflictsDto,
  ): Promise<LessonConflict[]> {
    const course = await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorId,
    );
    const lessonIds = dto.lessonIds ?? [];
    const trainers = dto.trainerIds?.map(userId => ({ userId, name: '' }));

    let planned: LessonSlot[];

    if (lessonIds.length > 0) {
      if (dto.count !== undefined || (dto.startsAt && lessonIds.length > 1)) {
        throw new BadRequestException('A new start applies to one lesson only');
      }

      const lessons: ScheduledLesson[] = await this.dataSource.query(
        `${LESSONS} AND l.course_id = $2 AND l.id = ANY($3::uuid[])`,
        [tenantId, courseId, lessonIds],
      );

      if (lessons.length !== lessonIds.length) {
        throw new NotFoundException('Lesson not found');
      }

      planned = lessons.map(lesson => ({
        startsAt: dto.startsAt ? new Date(dto.startsAt) : lesson.startsAt,
        durationMinutes: dto.durationOverrideMinutes === undefined
          ? lesson.durationMinutes
          : dto.durationOverrideMinutes ?? course.defaultDurationMinutes,
        location: dto.locationOverride === undefined
          ? lesson.location
          : dto.locationOverride ?? course.defaultLocation,
        trainers: trainers ?? lesson.trainers,
      }));
    } else {
      if (!dto.startsAt) throw new BadRequestException('startsAt required');

      const slot = {
        durationMinutes:
          dto.durationOverrideMinutes ?? course.defaultDurationMinutes,
        location: dto.locationOverride ?? course.defaultLocation,
        // Same default as LessonTrainersService.assignDefault.
        trainers: trainers ?? await this.defaultTrainers(
          tenantId, courseId, course.responsibleTrainerId,
        ),
      };
      const dates = await this.dates(
        tenantId, new Date(dto.startsAt), dto.count ?? 1,
      );
      planned = dates.map(startsAt => ({ ...slot, startsAt }));
    }

    const from = Math.min(...planned.map(slot => slot.startsAt.getTime()));
    const to = Math.max(...planned.map(slotEnd));
    const existing: ScheduledLesson[] = await this.dataSource.query(
      `${LESSONS}
         AND l.status <> 'CANCELLED'
         AND c.status NOT IN ('CANCELLED', 'ARCHIVED')
         AND l.id <> ALL($2::uuid[])
         AND l.starts_at < $4
         AND l.starts_at + (${DURATION}) * interval '1 minute' > $3
       ORDER BY l.starts_at`,
      [tenantId, lessonIds, new Date(from), new Date(to)],
    );

    return findLessonConflicts(planned, existing);
  }

  private async defaultTrainers(
    tenantId: string, courseId: string, userId: string,
  ): Promise<LessonSlot['trainers']> {
    return this.dataSource.query(
      `SELECT user_id AS "userId", '' AS "name" FROM course_trainers
       WHERE tenant_id = $1 AND course_id = $2 AND user_id = $3`,
      [tenantId, courseId, userId],
    );
  }

  private async dates(
    tenantId: string, start: Date, count: number,
  ): Promise<Date[]> {
    if (count === 1) return [start];

    const [tenant]: Array<{ timezone: string }> = await this.dataSource.query(
      `SELECT timezone FROM tenants WHERE id = $1`,
      [tenantId],
    );
    if (!tenant) throw new NotFoundException('Studio not found');

    return generateWeeklyLessonDates(start, tenant.timezone, count);
  }
}
