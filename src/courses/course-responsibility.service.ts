import { Injectable, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

@Injectable()
export class CourseResponsibilityService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  async getBusinessOwnerId(tenantId: string, manager: EntityManager = this.dataSource.manager): Promise<string> {
    const rows: Array<{ userId: string }> = await manager.query(
      `SELECT DISTINCT tur.user_id AS "userId"
       FROM tenant_user_roles tur
       INNER JOIN tenant_users tu
         ON tu.tenant_id = tur.tenant_id
        AND tu.user_id = tur.user_id
       INNER JOIN roles r ON r.id = tur.role_id
       WHERE tur.tenant_id = $1
         AND r.name = 'BUSINESS_OWNER'`,
      [tenantId],
    );

    if (rows.length !== 1) {
      throw new ConflictException(
        "Expected exactly one BUSINESS_OWNER for tenant",
      );
    }

    return rows[0].userId;
  }

  async isStaffMember(tenantId: string, userId: string, manager: EntityManager = this.dataSource.manager): Promise<boolean> {
    const rows: Array<{ exists: boolean }> = await manager.query(
      `SELECT EXISTS (
         SELECT 1 FROM tenant_user_roles tur
         INNER JOIN tenant_users tu
           ON tu.tenant_id = tur.tenant_id
          AND tu.user_id = tur.user_id
         INNER JOIN roles r ON r.id = tur.role_id
         WHERE tur.tenant_id = $1
           AND tur.user_id = $2
           AND r.name = 'STAFF_MEMBER'
       ) AS "exists"`,
      [tenantId, userId],
    );
    return rows[0]?.exists === true;
  }

  async isCourseTrainer(
    tenantId: string, courseId: string, userId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<boolean> {
    const rows: Array<{ exists: boolean }> = await manager.query(
      `SELECT EXISTS (
         SELECT 1 FROM course_trainers
         WHERE tenant_id = $1 AND course_id = $2 AND user_id = $3
       ) AS "exists"`,
      [tenantId, courseId, userId],
    );
    return rows[0]?.exists === true;
  }

  async transferCourseResponsibility(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    newResponsibleUserId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const courses: Array<{ id: string }> = await manager.query(
        `SELECT id FROM courses
         WHERE tenant_id = $1 AND id = $2
         FOR UPDATE`,
        [tenantId, courseId],
      );

      if (courses.length !== 1) {
        throw new NotFoundException("Course not found");
      }

      const ownerId = await this.getBusinessOwnerId(tenantId, manager);

      if (actorUserId !== ownerId) {
        throw new ForbiddenException("Only BUSINESS_OWNER may transfer responsibility");
      }

      if (newResponsibleUserId !== ownerId) {
        const staff = await this.isStaffMember(
          tenantId, newResponsibleUserId, manager,
        );
        const trainer = await this.isCourseTrainer(
          tenantId, courseId, newResponsibleUserId, manager,
        );

        if (!staff || !trainer) {
          throw new ForbiddenException("New responsible user must be assigned STAFF_MEMBER and CourseTrainer");
        }
      }

      await manager.query(
        `UPDATE courses SET responsible_trainer_id = $1, updated_at = now()
         WHERE tenant_id = $2 AND id = $3`,
        [newResponsibleUserId, tenantId, courseId],
      );
    });
  }

  async removeStaffMemberFromStudio(
    tenantId: string,
    actorUserId: string,
    targetUserId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const ownerId = await this.getBusinessOwnerId(tenantId, manager);

      if (actorUserId !== ownerId || targetUserId === ownerId) {
        throw new ForbiddenException("BUSINESS_OWNER required");
      }

      const membership: Array<{ user_id: string }> = await manager.query(
        `SELECT user_id FROM tenant_users
         WHERE tenant_id = $1 AND user_id = $2
         FOR UPDATE`,
        [tenantId, targetUserId],
      );

      if (membership.length !== 1) {
        throw new NotFoundException("Studio membership not found");
      }

      if (!(await this.isStaffMember(tenantId, targetUserId, manager))) {
        throw new NotFoundException("STAFF_MEMBER assignment not found");
      }

      await manager.query(
        `UPDATE courses
         SET responsible_trainer_id = $1, updated_at = now()
         WHERE tenant_id = $2 AND responsible_trainer_id = $3`,
        [ownerId, tenantId, targetUserId],
      );

      await manager.query(
        `DELETE FROM lesson_trainers
         WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, targetUserId],
      );

      await manager.query(
        `DELETE FROM course_trainers
         WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, targetUserId],
      );

      const result: Array<{ user_id: string }> = await manager.query(
        `DELETE FROM tenant_user_roles
         WHERE tenant_id = $1 AND user_id = $2
           AND role_id IN (
             SELECT id FROM roles
             WHERE name = 'STAFF_MEMBER'
               AND is_system_role = true
           )
         RETURNING user_id`,
        [tenantId, targetUserId],
      );

      if (result.length !== 1) {
        throw new ConflictException("STAFF_MEMBER removal failed");
      }
    });
  }

  async transferBusinessOwner(
    tenantId: string,
    currentOwnerId: string,
    newOwnerId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const tenants: Array<{ id: string }> = await manager.query(
        `SELECT id FROM tenants WHERE id = $1 FOR UPDATE`,
        [tenantId],
      );

      if (tenants.length !== 1) {
        throw new NotFoundException("Studio not found");
      }

      const ownerId = await this.getBusinessOwnerId(tenantId, manager);

      if (ownerId !== currentOwnerId || newOwnerId === currentOwnerId) {
        throw new ForbiddenException("Invalid BUSINESS_OWNER transfer");
      }

      const members: Array<{ user_id: string }> = await manager.query(
        `SELECT user_id FROM tenant_users
         WHERE tenant_id = $1 AND user_id = $2
         FOR UPDATE`,
        [tenantId, newOwnerId],
      );

      if (members.length !== 1) {
        throw new NotFoundException("New owner is not a studio member");
      }

      const roles: Array<{ id: string }> = await manager.query(
        `SELECT id FROM roles
         WHERE name = 'BUSINESS_OWNER'
           AND tenant_id IS NULL
           AND is_system_role = true`,
      );

      if (roles.length !== 1) {
        throw new ConflictException("BUSINESS_OWNER role invalid");
      }

      await manager.query(
        `DELETE FROM tenant_user_roles
         WHERE tenant_id = $1 AND user_id = $2 AND role_id = $3`,
        [tenantId, currentOwnerId, roles[0].id],
      );

      await manager.query(
        `INSERT INTO tenant_user_roles (tenant_id, user_id, role_id)
         VALUES ($1, $2, $3)`,
        [tenantId, newOwnerId, roles[0].id],
      );

      await manager.query(
        `UPDATE courses
         SET responsible_trainer_id = $1, updated_at = now()
         WHERE tenant_id = $2 AND responsible_trainer_id = $3`,
        [newOwnerId, tenantId, currentOwnerId],
      );
    });
  }
}
