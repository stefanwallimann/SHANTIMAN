import { ConflictException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { notifyMembershipEnded } from '../notifications/course-notifications.js';

/** Without a system role a user could not log in, so they become a MEMBER. */
export async function ensureSystemRole(
  manager: EntityManager, tenantId: string, userId: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO tenant_user_roles (tenant_id, user_id, role_id)
     SELECT $1, $2, id FROM roles
     WHERE name = 'MEMBER'
       AND tenant_id IS NULL
       AND is_system_role = true
       AND NOT EXISTS (
         SELECT 1 FROM tenant_user_roles tur
         INNER JOIN roles r ON r.id = tur.role_id
         WHERE tur.tenant_id = $1 AND tur.user_id = $2
           AND r.is_system_role = true
       )
     ON CONFLICT DO NOTHING`,
    [tenantId, userId],
  );
}

/** Makes the user a member of the studio, also again after it had ended. */
export async function admitToStudio(
  manager: EntityManager, tenantId: string, userId: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO tenant_users (tenant_id, user_id) VALUES ($1, $2)
     ON CONFLICT (tenant_id, user_id)
     DO UPDATE SET status = 'ACTIVE', ended_at = NULL
     WHERE tenant_users.status = 'ENDED'`,
    [tenantId, userId],
  );
  await ensureSystemRole(manager, tenantId, userId);
}

/**
 * Ends the membership of a plain member. Approved enrollments end, pending
 * ones are withdrawn; the rows stay as history. Owners and staff must give up
 * their role first, so that no course or studio is left without one.
 *
 * Enrollments are locked before the membership, in the same order as in
 * CourseEnrollmentService.approveEnrollment.
 */
export async function endStudioMembership(
  manager: EntityManager, tenantId: string, userId: string, actorId: string,
): Promise<void> {
  await manager.query(
    `SELECT id FROM course_enrollments
     WHERE tenant_id = $1 AND user_id = $2 AND status IN ('PENDING', 'APPROVED')
     ORDER BY id FOR UPDATE`,
    [tenantId, userId],
  );
  const members: unknown[] = await manager.query(
    `SELECT user_id FROM tenant_users
     WHERE tenant_id = $1 AND user_id = $2 AND status = 'ACTIVE'
     FOR UPDATE`,
    [tenantId, userId],
  );
  if (members.length !== 1) {
    throw new NotFoundException('Studio membership not found');
  }

  const roles: unknown[] = await manager.query(
    `SELECT 1 FROM tenant_user_roles tur
     INNER JOIN roles r ON r.id = tur.role_id
     WHERE tur.tenant_id = $1 AND tur.user_id = $2
       AND r.is_system_role AND r.name IN ('BUSINESS_OWNER', 'STAFF_MEMBER')`,
    [tenantId, userId],
  );
  if (roles.length > 0) {
    throw new ConflictException('Owner or staff role must be removed first');
  }

  await manager.query(
    `UPDATE course_enrollments
     SET status = 'ENDED', ended_at = now(), ended_by_user_id = $3,
         updated_at = now()
     WHERE tenant_id = $1 AND user_id = $2 AND status = 'APPROVED'`,
    [tenantId, userId, actorId],
  );
  await manager.query(
    `UPDATE course_enrollments SET status = 'WITHDRAWN', updated_at = now()
     WHERE tenant_id = $1 AND user_id = $2 AND status = 'PENDING'`,
    [tenantId, userId],
  );
  await manager.query(
    'DELETE FROM tenant_user_roles WHERE tenant_id = $1 AND user_id = $2',
    [tenantId, userId],
  );
  await manager.query(
    `UPDATE tenant_users SET status = 'ENDED', ended_at = now()
     WHERE tenant_id = $1 AND user_id = $2`,
    [tenantId, userId],
  );
  await notifyMembershipEnded(manager, tenantId, userId, actorId);
}
