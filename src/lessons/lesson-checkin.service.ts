import {
  Injectable, ForbiddenException,
  BadRequestException, NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { LessonCheckin } from './entities/lesson-checkin.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { hasSelfService } from '../tenants/self-service.js';

@Injectable()
export class LessonCheckinService {
  constructor(private readonly dataSource: DataSource) {}

  private async lockCheckin(
    manager: any,
    tenantId: string,
    lessonId: string,
    userId: string,
  ): Promise<void> {
    await manager.query(
      `SELECT pg_advisory_xact_lock(
        hashtext($1),
        hashtext($2)
      )`,
      [tenantId, `${lessonId}:${userId}`],
    );
  }

  private async assertEligible(
    manager: any,
    tenantId: string,
    courseId: string,
    lessonId: string,
    userId: string,
  ): Promise<void> {
    const course = await manager.getRepository(Course).findOne({
      where: { id: courseId, tenantId },
    });

    if (!course) throw new NotFoundException('Course not found');

    if (course.status !== 'PUBLISHED') {
      throw new BadRequestException('Course is not published');
    }

    if (
      !course.lessonCheckinEnabled ||
      !(await hasSelfService(manager, tenantId))
    ) {
      throw new ForbiddenException('Lesson check-in disabled');
    }

    const lesson = await manager.getRepository(Lesson).findOne({
      where: { id: lessonId, courseId, tenantId },
    });

    if (!lesson) throw new NotFoundException('Lesson not found');

    if (lesson.status !== 'SCHEDULED') {
      throw new BadRequestException('Lesson is not scheduled');
    }

    if (lesson.startsAt <= new Date()) {
      throw new BadRequestException('Lesson already started');
    }

    const enrollment = await manager.getRepository(CourseEnrollment).findOne({
      where: { tenantId, courseId, userId, status: 'APPROVED' },
    });

    if (!enrollment) {
      throw new ForbiddenException('Approved course enrollment required');
    }
  }

  async listLessonCheckins(
    tenantId: string,
    courseId: string,
    lessonId: string,
  ): Promise<LessonCheckin[]> {
    return this.dataSource.getRepository(LessonCheckin).find({
      where: { tenantId, courseId, lessonId },
      order: { checkedInAt: "ASC" },
    });
  }

  async checkIn(
    tenantId: string,
    courseId: string,
    lessonId: string,
    userId: string,
  ): Promise<LessonCheckin> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockCheckin(manager, tenantId, lessonId, userId);
      await this.assertEligible(
        manager, tenantId, courseId, lessonId, userId,
      );

      const repo = manager.getRepository(LessonCheckin);
      let checkin = await repo.findOne({
        where: { tenantId, lessonId, userId },
      });

      if (checkin) {
        if (checkin.status === 'CHECKED_IN') return checkin;

        checkin.status = 'CHECKED_IN';
        checkin.checkedInAt = new Date();
      } else {
        checkin = repo.create({
          tenantId,
          courseId,
          lessonId,
          userId,
          status: 'CHECKED_IN',
          checkedInAt: new Date(),
        });
      }

      return repo.save(checkin);
    });
  }

  async withdrawCheckin(
    tenantId: string,
    courseId: string,
    lessonId: string,
    userId: string,
  ): Promise<LessonCheckin> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockCheckin(manager, tenantId, lessonId, userId);
      await this.assertEligible(
        manager, tenantId, courseId, lessonId, userId,
      );

      const repo = manager.getRepository(LessonCheckin);
      const checkin = await repo.findOne({
        where: { tenantId, courseId, lessonId, userId },
      });

      if (!checkin || checkin.status !== 'CHECKED_IN') {
        throw new BadRequestException('No active lesson check-in');
      }

      checkin.status = 'WITHDRAWN';
      return repo.save(checkin);
    });
  }
}
