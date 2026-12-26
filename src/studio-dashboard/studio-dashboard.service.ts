import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface CourseOccupancy {
  courseId: string;
  title: string;
  capacity: number;
  /** Approved requests and people admitted directly. */
  participants: number;
}

export interface StudioFigures {
  lessonsThisWeek: number;
  /** Requests of the last 7 days, whatever became of them. */
  requests: number;
  /** The same for the 7 days before. */
  previousRequests: number;
  /** Overbooked courses do not reduce the free places of others. */
  freePlaces: number;
  /** Published courses. */
  courses: CourseOccupancy[];
}

export interface LessonToday {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  startsAt: Date;
  status: string;
  location: string | null;
  durationMinutes: number;
  capacity: number;
  participants: number;
  /** Names of the planned trainers. */
  trainers: string[];
}

export interface OpenRequest {
  id: string;
  courseId: string;
  courseTitle: string;
  status: 'PENDING';
  requestedAt: Date;
  userId: string | null;
  firstName: string | null;
  lastName: string | null;
  isStudioMember: boolean;
  freePlaces: number;
}

const PARTICIPANTS = `(SELECT count(*)::int FROM course_enrollments e
  WHERE e.tenant_id = c.tenant_id AND e.course_id = c.id
    AND e.status = 'APPROVED')`;

/** Released lessons of open courses, and those that took place. */
const TAKES_PLACE = `(l.status = 'COMPLETED'
  OR (l.status = 'SCHEDULED' AND c.status = 'PUBLISHED'))`;

/**
 * Figures and lists over all courses of a studio. Days and weeks are those of
 * the studio's time zone.
 */
@Injectable()
export class StudioDashboardService {
  constructor(private readonly dataSource: DataSource) {}

  async figures(tenantId: string): Promise<StudioFigures> {
    const [counts]: Array<Omit<StudioFigures, 'freePlaces' | 'courses'>> =
      await this.dataSource.query(
        `SELECT
           (SELECT count(*)::int FROM lessons l
            INNER JOIN courses c
              ON c.tenant_id = l.tenant_id AND c.id = l.course_id
            WHERE l.tenant_id = t.id AND ${TAKES_PLACE}
              AND date_trunc('week', l.starts_at AT TIME ZONE t.timezone)
                = date_trunc('week', now() AT TIME ZONE t.timezone)
           ) AS "lessonsThisWeek",
           r.requests, r.previous AS "previousRequests"
         FROM tenants t
         CROSS JOIN LATERAL (
           SELECT
             count(*) FILTER (WHERE e.requested_at > now() - interval '7 days')
               ::int AS requests,
             count(*) FILTER (WHERE e.requested_at <= now() - interval '7 days')
               ::int AS previous
           FROM course_enrollments e
           WHERE e.tenant_id = t.id
             AND e.requested_at > now() - interval '14 days'
             -- Equal times mark a direct admission, see addParticipant.
             AND e.decided_at IS DISTINCT FROM e.requested_at
         ) r
         WHERE t.id = $1`,
        [tenantId],
      );
    const courses: CourseOccupancy[] = await this.dataSource.query(
      `SELECT c.id AS "courseId", c.title, c.default_capacity AS capacity,
              ${PARTICIPANTS} AS participants
       FROM courses c
       WHERE c.tenant_id = $1 AND c.status = 'PUBLISHED'
       ORDER BY lower(c.title), c.id`,
      [tenantId],
    );

    return {
      ...counts,
      freePlaces: courses.reduce(
        (sum, { capacity, participants }) =>
          sum + Math.max(0, capacity - participants), 0,
      ),
      courses,
    };
  }

  /**
   * Lessons of today, also cancelled ones, but no drafts. With `trainerId`
   * only those of the courses this person is a trainer of.
   */
  async today(
    tenantId: string, trainerId: string | null,
  ): Promise<LessonToday[]> {
    return this.dataSource.query(
      `SELECT l.id AS "lessonId", c.id AS "courseId", c.title AS "courseTitle",
              l.starts_at AS "startsAt", l.status,
              CASE WHEN l.status = 'COMPLETED' THEN l.completed_location
                ELSE COALESCE(l.location_override, c.default_location)
                END AS location,
              COALESCE(
                CASE WHEN l.status = 'COMPLETED' THEN l.completed_duration_minutes
                  ELSE l.duration_override_minutes END,
                c.default_duration_minutes) AS "durationMinutes",
              COALESCE(
                CASE WHEN l.status = 'COMPLETED' THEN l.completed_capacity
                  ELSE l.capacity_override END,
                c.default_capacity) AS capacity,
              ${PARTICIPANTS} AS participants,
              ARRAY(
                SELECT concat_ws(' ', u."firstName", u."lastName")
                FROM lesson_trainers lt
                INNER JOIN users u ON u.id = lt.user_id
                WHERE lt.tenant_id = l.tenant_id AND lt.lesson_id = l.id
                ORDER BY lower(u."lastName"), lower(u."firstName")
              ) AS trainers
       FROM lessons l
       INNER JOIN courses c ON c.tenant_id = l.tenant_id AND c.id = l.course_id
       INNER JOIN tenants t ON t.id = l.tenant_id
       WHERE l.tenant_id = $1
         AND (${TAKES_PLACE}
           OR (l.status = 'CANCELLED' AND c.status = 'PUBLISHED'))
         AND (l.starts_at AT TIME ZONE t.timezone)::date
           = (now() AT TIME ZONE t.timezone)::date
         AND ($2::uuid IS NULL OR c.responsible_trainer_id = $2 OR EXISTS (
           SELECT 1 FROM course_trainers ct
           WHERE ct.tenant_id = c.tenant_id AND ct.course_id = c.id
             AND ct.user_id = $2
         ))
       ORDER BY l.starts_at, lower(c.title), l.id`,
      [tenantId, trainerId],
    );
  }

  /**
   * Open requests, oldest first. With `responsibleId` only those this person
   * may decide, as in CourseEnrollmentService.assertCanDecide.
   */
  async openRequests(
    tenantId: string, responsibleId: string | null,
  ): Promise<OpenRequest[]> {
    return this.dataSource.query(
      `SELECT p.id, c.id AS "courseId", c.title AS "courseTitle", p.status,
              p.requested_at AS "requestedAt", p.user_id AS "userId",
              u."firstName", u."lastName",
              EXISTS (
                SELECT 1 FROM tenant_users tu
                WHERE tu.tenant_id = p.tenant_id AND tu.user_id = p.user_id
                  AND tu.status = 'ACTIVE'
              ) AS "isStudioMember",
              GREATEST(0, c.default_capacity - ${PARTICIPANTS}) AS "freePlaces"
       FROM course_enrollments p
       INNER JOIN courses c ON c.tenant_id = p.tenant_id AND c.id = p.course_id
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.tenant_id = $1 AND p.status = 'PENDING'
         AND c.status = 'PUBLISHED'
         AND ($2::uuid IS NULL OR c.responsible_trainer_id = $2)
       ORDER BY p.requested_at, p.id`,
      [tenantId, responsibleId],
    );
  }
}
