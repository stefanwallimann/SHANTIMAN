import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { endStudioMembership } from '../courses/studio-membership.js';

/** Course titles that ending the membership affects. */
export interface AffectedCourses {
  participations: string[];
  requests: string[];
}

export interface StudioMember extends AffectedCourses {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
}

const AFFECTED = `
  ARRAY(SELECT c.title::text FROM course_enrollments e
        INNER JOIN courses c ON c.tenant_id = e.tenant_id AND c.id = e.course_id
        WHERE e.tenant_id = tu.tenant_id AND e.user_id = tu.user_id
          AND e.status = 'APPROVED' ORDER BY lower(c.title)) AS participations,
  ARRAY(SELECT c.title::text FROM course_enrollments e
        INNER JOIN courses c ON c.tenant_id = e.tenant_id AND c.id = e.course_id
        WHERE e.tenant_id = tu.tenant_id AND e.user_id = tu.user_id
          AND e.status = 'PENDING' ORDER BY lower(c.title)) AS requests`;

@Injectable()
export class StudioMembersService {
  constructor(private readonly dataSource: DataSource) {}

  /** Plain members only: owners and staff are managed through their role. */
  async findMembers(tenantId: string): Promise<StudioMember[]> {
    return this.dataSource.query(
      `SELECT u.id AS "userId", u."firstName", u."lastName", u.email, ${AFFECTED}
       FROM tenant_users tu
       INNER JOIN users u ON u.id = tu.user_id AND u.deleted_at IS NULL
       WHERE tu.tenant_id = $1 AND tu.status = 'ACTIVE'
         AND NOT EXISTS (
           SELECT 1 FROM tenant_user_roles tur
           INNER JOIN roles r ON r.id = tur.role_id
           WHERE tur.tenant_id = tu.tenant_id AND tur.user_id = tu.user_id
             AND r.is_system_role
             AND r.name IN ('BUSINESS_OWNER', 'STAFF_MEMBER')
         )
       ORDER BY lower(u."lastName"), lower(u."firstName"), u.id`,
      [tenantId],
    );
  }

  async findAffected(
    tenantId: string, userId: string,
  ): Promise<AffectedCourses> {
    const [affected]: AffectedCourses[] = await this.dataSource.query(
      `SELECT ${AFFECTED} FROM tenant_users tu
       WHERE tu.tenant_id = $1 AND tu.user_id = $2 AND tu.status = 'ACTIVE'`,
      [tenantId, userId],
    );
    if (!affected) throw new NotFoundException('Studio membership not found');
    return affected;
  }

  async endMembership(
    tenantId: string, userId: string, actorId: string,
  ): Promise<void> {
    await this.dataSource.transaction(manager =>
      endStudioMembership(manager, tenantId, userId, actorId));
  }

  /** The user's latest enrollment per course, in all studios. */
  async findEnrollments(userId: string) {
    return this.dataSource.query(
      `SELECT * FROM (
         SELECT DISTINCT ON (e.course_id)
                e.id, e.course_id AS "courseId", e.status,
                e.requested_at AS "requestedAt",
                e.decision_reason AS "decisionReason",
                c.title AS "courseTitle",
                t.id AS "studioId", t.name AS "studioName",
                (t.is_active AND c.status = 'PUBLISHED') AS "isAvailable"
         FROM course_enrollments e
         INNER JOIN courses c
           ON c.tenant_id = e.tenant_id AND c.id = e.course_id
         INNER JOIN tenants t ON t.id = e.tenant_id
         WHERE e.user_id = $1
         ORDER BY e.course_id, e.requested_at DESC
       ) latest
       ORDER BY "requestedAt" DESC`,
      [userId],
    );
  }
}
