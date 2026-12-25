import {
  Injectable, ForbiddenException,
  BadRequestException, NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { LessonTrainer } from './entities/lesson-trainer.entity.js';
import { LessonAttendance } from './entities/lesson-attendance.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';

@Injectable()
export class LessonAttendanceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly roleResolver: TenantRoleResolverService,
  ) {}

  async assertCanRecordAttendance(
    tenantId: string,
    courseId: string,
    lessonId: string,
    actorId: string,
  ): Promise<void> {
    const lesson = await this.dataSource.getRepository(Lesson).findOne({
      where: { tenantId, courseId, id: lessonId },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    const access = await this.roleResolver.resolve(tenantId, actorId);

    if (access.roles.includes('BUSINESS_OWNER')) return;

    if (!access.roles.includes('STAFF_MEMBER')) {
      throw new ForbiddenException('Attendance management not permitted');
    }

    if (access.permissions.includes('courses.manage_studio')) return;

    const course = await this.dataSource.getRepository(Course).findOne({
      where: { tenantId, id: courseId },
    });

    if (!course) throw new NotFoundException('Course not found');

    if (course.responsibleTrainerId === actorId) return;

    const assigned = await this.dataSource.getRepository(LessonTrainer).findOne({
      where: { tenantId, courseId, lessonId, userId: actorId },
    });

    if (!assigned) {
      throw new ForbiddenException('Attendance management not permitted');
    }
  }

  async listLessonAttendances(
    tenantId: string,
    courseId: string,
    lessonId: string,
  ): Promise<LessonAttendance[]> {
    return this.dataSource.getRepository(LessonAttendance).find({
      where: { tenantId, courseId, lessonId },
      order: { recordedAt: "ASC" },
    });
  }

  async recordAttendance(
    tenantId: string,
    courseId: string,
    lessonId: string,
    userId: string,
    actorId: string,
    status: 'PRESENT' | 'ABSENT',
  ): Promise<LessonAttendance> {
    await this.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );

    if (!['PRESENT', 'ABSENT'].includes(status)) {
      throw new BadRequestException('Invalid attendance status');
    }

    return this.dataSource.transaction(async (manager) => {
      await manager.query(
        `SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))`,
        [tenantId, `${lessonId}:${userId}`],
      );

      const lesson = await manager.getRepository(Lesson).findOne({
        where: { tenantId, courseId, id: lessonId },
      });

      if (!lesson) {
        throw new NotFoundException("Lesson not found");
      }

      if (lesson.status !== "SCHEDULED") {
        throw new BadRequestException(
          "Attendance recording requires a scheduled lesson",
        );
      }

      const enrollment = await manager.getRepository(CourseEnrollment).findOne({
        where: { tenantId, courseId, userId, status: 'APPROVED' },
      });

      if (!enrollment) {
        throw new ForbiddenException('Approved course enrollment required');
      }

      const repo = manager.getRepository(LessonAttendance);

      const existing = await repo.findOne({
        where: { tenantId, lessonId, userId },
      });

      if (existing) {
        throw new BadRequestException('Attendance already recorded');
      }

      return repo.save(repo.create({
        tenantId,
        courseId,
        lessonId,
        userId,
        status,
        recordedByUserId: actorId,
        recordedAt: new Date(),
      }));
    });
  }

  async correctAttendance(
    tenantId: string,
    courseId: string,
    lessonId: string,
    userId: string,
    actorId: string,
    status: 'PRESENT' | 'ABSENT',
  ): Promise<LessonAttendance> {
    await this.assertCanRecordAttendance(
      tenantId, courseId, lessonId, actorId,
    );

    if (!['PRESENT', 'ABSENT'].includes(status)) {
      throw new BadRequestException('Invalid attendance status');
    }

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(LessonAttendance);

      const attendance = await repo
        .createQueryBuilder('attendance')
        .setLock('pessimistic_write')
        .where('attendance.tenantId = :tenantId', { tenantId })
        .andWhere('attendance.courseId = :courseId', { courseId })
        .andWhere('attendance.lessonId = :lessonId', { lessonId })
        .andWhere('attendance.userId = :userId', { userId })
        .getOne();

      if (!attendance) {
        throw new NotFoundException('Attendance not found');
      }

      attendance.status = status;
      attendance.correctedByUserId = actorId;
      attendance.correctedAt = new Date();

      return repo.save(attendance);
    });
  }

}
