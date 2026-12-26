import { Injectable, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { removeTrainerAssignments } from './trainer-assignments.js';

export type OwnerRank = "PRIMARY" | "SECONDARY";

export interface StudioOwner {
  userId: string;
  firstName: string;
  lastName: string;
  rank: OwnerRank | null;
}

export type StudioStaffMember = Pick<StudioOwner, "userId" | "firstName" | "lastName">;

@Injectable()
export class CourseResponsibilityService {
  constructor(
    private readonly dataSource: DataSource,
  ) {}

  /** A studio has one PRIMARY and at most one SECONDARY BUSINESS_OWNER. */
  async getPrimaryOwnerId(tenantId: string, manager: EntityManager = this.dataSource.manager): Promise<string> {
    const primary = (await this.findOwners(tenantId, manager))
      .find((owner) => owner.rank === "PRIMARY");

    if (!primary) {
      throw new ConflictException("Studio has no PRIMARY BUSINESS_OWNER");
    }

    return primary.userId;
  }

  async findOwners(tenantId: string, manager: EntityManager = this.dataSource.manager): Promise<StudioOwner[]> {
    return manager.query(
      `SELECT tur.user_id AS "userId", u."firstName", u."lastName",
              tur.owner_rank AS "rank"
       FROM tenant_user_roles tur
       INNER JOIN tenant_users tu
         ON tu.tenant_id = tur.tenant_id
        AND tu.user_id = tur.user_id
       INNER JOIN roles r ON r.id = tur.role_id
       INNER JOIN users u ON u.id = tur.user_id
       WHERE tur.tenant_id = $1
         AND r.name = 'BUSINESS_OWNER'
       ORDER BY tur.owner_rank`,
      [tenantId],
    );
  }

  async isBusinessOwner(tenantId: string, userId: string, manager: EntityManager = this.dataSource.manager): Promise<boolean> {
    return this.hasRole(tenantId, userId, "BUSINESS_OWNER", manager);
  }

  async isStaffMember(tenantId: string, userId: string, manager: EntityManager = this.dataSource.manager): Promise<boolean> {
    return this.hasRole(tenantId, userId, "STAFF_MEMBER", manager);
  }

  private async hasRole(tenantId: string, userId: string, role: string, manager: EntityManager): Promise<boolean> {
    const rows: Array<{ exists: boolean }> = await manager.query(
      `SELECT EXISTS (
         SELECT 1 FROM tenant_user_roles tur
         INNER JOIN tenant_users tu
           ON tu.tenant_id = tur.tenant_id
          AND tu.user_id = tur.user_id
         INNER JOIN roles r ON r.id = tur.role_id
         WHERE tur.tenant_id = $1
           AND tur.user_id = $2
           AND r.name = $3
       ) AS "exists"`,
      [tenantId, userId, role],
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

      if (!(await this.isBusinessOwner(tenantId, actorUserId, manager))) {
        throw new ForbiddenException("Only BUSINESS_OWNER may transfer responsibility");
      }

      if (!(await this.isBusinessOwner(tenantId, newResponsibleUserId, manager))) {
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

  /** Owners are left out: they are managed through their owner role. */
  async findStaff(tenantId: string): Promise<StudioStaffMember[]> {
    return this.dataSource.manager.query(
      `SELECT tur.user_id AS "userId", u."firstName", u."lastName"
       FROM tenant_user_roles tur
       INNER JOIN tenant_users tu
         ON tu.tenant_id = tur.tenant_id
        AND tu.user_id = tur.user_id
       INNER JOIN roles r ON r.id = tur.role_id
       INNER JOIN users u ON u.id = tur.user_id
       WHERE tur.tenant_id = $1
         AND r.name = 'STAFF_MEMBER'
         AND r.is_system_role = true
         AND NOT EXISTS (
           SELECT 1 FROM tenant_user_roles owner_tur
           INNER JOIN roles owner_role ON owner_role.id = owner_tur.role_id
           WHERE owner_tur.tenant_id = tur.tenant_id
             AND owner_tur.user_id = tur.user_id
             AND owner_role.name = 'BUSINESS_OWNER'
         )
       ORDER BY u."lastName", u."firstName"`,
      [tenantId],
    );
  }

  /** Both owners may appoint staff. Existing roles of the user are kept. */
  async appointStaffMember(tenantId: string, actorUserId: string, userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (!(await this.isBusinessOwner(tenantId, actorUserId, manager))) {
        throw new ForbiddenException("BUSINESS_OWNER required");
      }
      await this.lockMembership(tenantId, userId, manager);

      if (await this.isBusinessOwner(tenantId, userId, manager)) {
        throw new ConflictException("BUSINESS_OWNER cannot be appointed STAFF_MEMBER");
      }
      if (await this.isStaffMember(tenantId, userId, manager)) {
        throw new ConflictException("User is already STAFF_MEMBER");
      }
      await this.assertNoPlatformAdmin(userId, manager);

      await manager.query(
        `INSERT INTO tenant_user_roles (tenant_id, user_id, role_id)
         SELECT $1, $2, id FROM roles
         WHERE name = 'STAFF_MEMBER'
           AND tenant_id IS NULL
           AND is_system_role = true`,
        [tenantId, userId],
      );
    });
  }

  /**
   * Also removes trainer assignments and custom studio roles, so nothing comes
   * back on a later re-appointment. Responsible courses go to the PRIMARY.
   */
  async removeStaffMemberFromStudio(
    tenantId: string,
    actorUserId: string,
    targetUserId: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (
        !(await this.isBusinessOwner(tenantId, actorUserId, manager)) ||
        (await this.isBusinessOwner(tenantId, targetUserId, manager))
      ) {
        throw new ForbiddenException("BUSINESS_OWNER required");
      }

      await this.lockMembership(tenantId, targetUserId, manager);

      if (!(await this.isStaffMember(tenantId, targetUserId, manager))) {
        throw new NotFoundException("STAFF_MEMBER assignment not found");
      }

      await this.reassignCourses(
        tenantId, targetUserId, await this.getPrimaryOwnerId(tenantId, manager), manager,
      );

      await removeTrainerAssignments(manager, tenantId, targetUserId);

      // TypeORM returns [rows, affected] for DELETE ... RETURNING.
      const [removed]: [Array<{ user_id: string }>, number] = await manager.query(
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

      if (removed.length !== 1) {
        throw new ConflictException("STAFF_MEMBER removal failed");
      }

      await manager.query(
        `DELETE FROM tenant_user_roles
         WHERE tenant_id = $1 AND user_id = $2
           AND role_id IN (
             SELECT id FROM roles
             WHERE tenant_id = $1 AND is_system_role = false
           )`,
        [tenantId, targetUserId],
      );
      await this.ensureSystemRole(tenantId, targetUserId, manager);
    });
  }

  /** PRIMARY and SECONDARY swap ranks; courses of the former PRIMARY move along. */
  async transferPrimaryOwner(tenantId: string, actorUserId: string, newPrimaryUserId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const owners = await this.lockOwnersAsPrimary(tenantId, actorUserId, manager);

      if (!owners.some((owner) => owner.userId === newPrimaryUserId && owner.rank === "SECONDARY")) {
        throw new ConflictException("New PRIMARY must be the SECONDARY BUSINESS_OWNER");
      }
      await this.assertNoPlatformAdmin(newPrimaryUserId, manager);

      // The unique index allows each rank once, so the actor's rank is cleared first.
      await this.setOwnerRank(tenantId, actorUserId, null, manager);
      await this.setOwnerRank(tenantId, newPrimaryUserId, "PRIMARY", manager);
      await this.setOwnerRank(tenantId, actorUserId, "SECONDARY", manager);
      await this.reassignCourses(tenantId, actorUserId, newPrimaryUserId, manager);
    });
  }

  async appointSecondaryOwner(tenantId: string, actorUserId: string, userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const owners = await this.lockOwnersAsPrimary(tenantId, actorUserId, manager);

      if (owners.length !== 1) {
        throw new ConflictException("Studio already has a SECONDARY BUSINESS_OWNER");
      }
      if (userId === actorUserId) {
        throw new ConflictException("PRIMARY cannot be SECONDARY");
      }

      await this.lockMembership(tenantId, userId, manager);
      await this.assertNoPlatformAdmin(userId, manager);

      await manager.query(
        `INSERT INTO tenant_user_roles (tenant_id, user_id, role_id, owner_rank)
         SELECT $1, $2, id, 'SECONDARY' FROM roles
         WHERE name = 'BUSINESS_OWNER'
           AND tenant_id IS NULL
           AND is_system_role = true`,
        [tenantId, userId],
      );
    });
  }

  /**
   * Other roles of the user are kept; without one they become a MEMBER, so
   * they can still log in. Their courses go to the PRIMARY. Trainer
   * assignments end unless they are also STAFF_MEMBER.
   */
  async removeSecondaryOwner(tenantId: string, actorUserId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const owners = await this.lockOwnersAsPrimary(tenantId, actorUserId, manager);
      const secondary = owners.find((owner) => owner.rank === "SECONDARY");

      if (!secondary) {
        throw new NotFoundException("Studio has no SECONDARY BUSINESS_OWNER");
      }

      await this.reassignCourses(tenantId, secondary.userId, actorUserId, manager);
      await manager.query(
        `DELETE FROM tenant_user_roles
         WHERE tenant_id = $1 AND user_id = $2 AND owner_rank = 'SECONDARY'`,
        [tenantId, secondary.userId],
      );
      // Trainers must be owner or staff.
      if (!(await this.isStaffMember(tenantId, secondary.userId, manager))) {
        await removeTrainerAssignments(manager, tenantId, secondary.userId);
      }
      await this.ensureSystemRole(tenantId, secondary.userId, manager);
    });
  }

  private async lockMembership(tenantId: string, userId: string, manager: EntityManager): Promise<void> {
    const members: Array<{ user_id: string }> = await manager.query(
      `SELECT user_id FROM tenant_users
       WHERE tenant_id = $1 AND user_id = $2 AND status = 'ACTIVE'
       FOR UPDATE`,
      [tenantId, userId],
    );

    if (members.length !== 1) {
      throw new NotFoundException("Studio membership not found");
    }
  }

  /** Without a system role a user could not log in, so they become a MEMBER. */
  private async ensureSystemRole(tenantId: string, userId: string, manager: EntityManager): Promise<void> {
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
         )`,
      [tenantId, userId],
    );
  }

  /** Serializes owner changes of a studio and admits only its PRIMARY. */
  private async lockOwnersAsPrimary(tenantId: string, actorUserId: string, manager: EntityManager): Promise<StudioOwner[]> {
    const tenants: Array<{ id: string }> = await manager.query(
      `SELECT id FROM tenants WHERE id = $1 FOR UPDATE`,
      [tenantId],
    );

    if (tenants.length !== 1) {
      throw new NotFoundException("Studio not found");
    }

    const owners = await this.findOwners(tenantId, manager);

    if (!owners.some((owner) => owner.userId === actorUserId && owner.rank === "PRIMARY")) {
      throw new ForbiddenException("PRIMARY BUSINESS_OWNER required");
    }

    return owners;
  }

  /** A SUPER_ADMIN only gets platform sessions and could never use a studio role. */
  private async assertNoPlatformAdmin(userId: string, manager: EntityManager): Promise<void> {
    const admins: unknown[] = await manager.query(
      `SELECT 1 FROM user_roles ur
       INNER JOIN roles r ON r.id = ur."rolesId"
       WHERE ur."usersId" = $1 AND r.name = 'SUPER_ADMIN'`,
      [userId],
    );

    if (admins.length > 0) {
      throw new ConflictException("SUPER_ADMIN cannot hold a studio role");
    }
  }

  private async setOwnerRank(tenantId: string, userId: string, rank: OwnerRank | null, manager: EntityManager): Promise<void> {
    await manager.query(
      `UPDATE tenant_user_roles SET owner_rank = $1
       WHERE tenant_id = $2 AND user_id = $3
         AND role_id = (
           SELECT id FROM roles
           WHERE name = 'BUSINESS_OWNER'
             AND tenant_id IS NULL
             AND is_system_role = true
         )`,
      [rank, tenantId, userId],
    );
  }

  private async reassignCourses(tenantId: string, fromUserId: string, toUserId: string, manager: EntityManager): Promise<void> {
    await manager.query(
      `UPDATE courses
       SET responsible_trainer_id = $1, updated_at = now()
       WHERE tenant_id = $2 AND responsible_trainer_id = $3`,
      [toUserId, tenantId, fromUserId],
    );
  }
}
