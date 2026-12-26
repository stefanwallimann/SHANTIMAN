import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { CourseEnrollmentService } from '../courses/course-enrollment.service.js';
import { selfServiceOn } from '../tenants/self-service.js';

const MAX_RESULTS = 100;
const MAX_LESSONS = 20;

export interface StudioSummary {
  id: string;
  name: string;
  city: string | null;
  courseCount: number;
  isMember: boolean;
}

export interface OwnEnrollment {
  id: string;
  courseId: string;
  status: string;
  requestedAt: Date;
  decisionReason: string | null;
}

/**
 * What a studio shows to every signed-in user, also without a membership:
 * active studios with self-service and PUBLISHED courses only. The columns are
 * listed one by one so that internal fields (remarks, trainers, contact) stay
 * internal.
 */
const COURSE_COLUMNS = `
  c.id, c.title, c.description, c.status,
  c.default_location AS "defaultLocation",
  c.default_duration_minutes AS "defaultDurationMinutes",
  c.default_capacity AS "defaultCapacity"`;

/** The user's latest enrollment, or null. Expects the user id as $2. */
const OWN_ENROLLMENT = `
  (SELECT json_build_object(
     'id', e.id, 'courseId', e.course_id, 'status', e.status,
     'requestedAt', e.requested_at, 'decisionReason', e.decision_reason)
   FROM course_enrollments e
   WHERE e.tenant_id = c.tenant_id AND e.course_id = c.id AND e.user_id = $2
   ORDER BY e.requested_at DESC LIMIT 1) AS enrollment`;

@Injectable()
export class StudiosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly roleResolver: TenantRoleResolverService,
    private readonly enrollments: CourseEnrollmentService,
  ) {}

  async search(userId: string, search = ''): Promise<StudioSummary[]> {
    return this.dataSource.query(
      `SELECT t.id, t.name, t.city,
              (SELECT count(*)::int FROM courses c
               WHERE c.tenant_id = t.id AND c.status = 'PUBLISHED')
                AS "courseCount",
              EXISTS (
                SELECT 1 FROM tenant_users tu
                WHERE tu.tenant_id = t.id AND tu.user_id = $1
                  AND tu.status = 'ACTIVE'
              ) AS "isMember"
       FROM tenants t
       WHERE t.is_active AND ${selfServiceOn('t.id')}
         AND strpos(lower(concat_ws(' ', t.name, t.city)), lower($2)) > 0
       ORDER BY lower(t.name), t.id
       LIMIT ${MAX_RESULTS}`,
      [userId, search.trim()],
    );
  }

  async findOne(studioId: string, userId: string) {
    const [studio] = await this.dataSource.query(
      `SELECT id, name, street, zip_code AS "zipCode", city, country,
              description, website
       FROM tenants t
       WHERE t.id = $1 AND t.is_active AND ${selfServiceOn('t.id')}`,
      [studioId],
    );
    if (!studio) throw new NotFoundException('Studio not found');

    const { roles } = await this.roleResolver.resolve(studioId, userId);
    const courses = await this.dataSource.query(
      `SELECT ${COURSE_COLUMNS}, ${OWN_ENROLLMENT}
       FROM courses c
       WHERE c.tenant_id = $1 AND c.status = 'PUBLISHED'
       ORDER BY lower(c.title), c.id`,
      [studioId, userId],
    );

    return {
      ...studio,
      ...this.access(roles),
      courses,
    };
  }

  /** A course with its next scheduled lessons. */
  async findCourse(studioId: string, courseId: string, userId: string) {
    const [course] = await this.dataSource.query(
      `SELECT ${COURSE_COLUMNS}, ${OWN_ENROLLMENT}
       FROM courses c
       INNER JOIN tenants t ON t.id = c.tenant_id AND t.is_active
         AND ${selfServiceOn('t.id')}
       WHERE c.tenant_id = $1 AND c.id = $3 AND c.status = 'PUBLISHED'`,
      [studioId, userId, courseId],
    );
    if (!course) throw new NotFoundException('Course not found');

    const lessons = await this.dataSource.query(
      `SELECT l.id, l.starts_at AS "startsAt",
              COALESCE(l.location_override, c.default_location) AS location,
              COALESCE(l.duration_override_minutes, c.default_duration_minutes)
                AS "durationMinutes"
       FROM lessons l
       INNER JOIN courses c ON c.tenant_id = l.tenant_id AND c.id = l.course_id
       WHERE l.tenant_id = $1 AND l.course_id = $2
         AND l.status = 'SCHEDULED' AND l.starts_at > now()
       ORDER BY l.starts_at, l.id
       LIMIT ${MAX_LESSONS}`,
      [studioId, courseId],
    );

    const { roles } = await this.roleResolver.resolve(studioId, userId);
    return { ...course, ...this.access(roles), lessons };
  }

  async requestEnrollment(
    studioId: string, courseId: string, userId: string,
  ): Promise<OwnEnrollment> {
    await this.assertOpen(studioId);
    return this.own(
      await this.enrollments.requestEnrollment(studioId, courseId, userId),
    );
  }

  async withdrawEnrollment(
    studioId: string, courseId: string, enrollmentId: string, userId: string,
  ): Promise<OwnEnrollment> {
    await this.assertOpen(studioId);
    await this.enrollments.assertEnrollmentBelongsToCourse(
      studioId, courseId, enrollmentId,
    );
    return this.own(
      await this.enrollments.withdrawEnrollment(studioId, enrollmentId, userId),
    );
  }

  /**
   * As in TenantContextGuard an inactive studio is not writable; without
   * self-service it takes no requests either.
   */
  private async assertOpen(studioId: string): Promise<void> {
    const active: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM tenants t
       WHERE t.id = $1 AND t.is_active AND ${selfServiceOn('t.id')}`,
      [studioId],
    );
    if (active.length === 0) throw new ForbiddenException('Studio not available');
  }

  private access(roles: string[]) {
    return {
      isMember: roles.length > 0,
      canRequest: roles.length === 0 || roles.includes('MEMBER'),
    };
  }

  private own(
    { id, courseId, status, requestedAt, decisionReason }: OwnEnrollment,
  ): OwnEnrollment {
    return { id, courseId, status, requestedAt, decisionReason };
  }
}
