import {
  Injectable, ForbiddenException, NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { Course } from '../courses/entities/course.entity.js';
import { CourseTrainer } from '../courses/entities/course-trainer.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { Lesson } from '../lessons/entities/lesson.entity.js';
import { LessonTrainer } from '../lessons/entities/lesson-trainer.entity.js';
import { CourseMessage } from './entities/course-message.entity.js';
import { CreateCourseMessageDto } from './dto/create-course-message.dto.js';
import { UpdateCourseMessageDto } from './dto/update-course-message.dto.js';

@Injectable()
export class CourseMessagesService {
  constructor(
    private readonly db: DataSource,
    private readonly roles: TenantRoleResolverService,
  ) {}

  private async scope(
    tenantId: string, courseId: string, lessonId?: string,
  ): Promise<void> {
    const course = await this.db.getRepository(Course).findOne({
      where: { tenantId, id: courseId },
    });
    if (!course) throw new NotFoundException('Course not found');
    if (lessonId) {
      const lesson = await this.db.getRepository(Lesson).findOne({
        where: { tenantId, courseId, id: lessonId },
      });
      if (!lesson) throw new NotFoundException('Lesson not found');
    }
  }

  private async trainerAccess(
    tenantId: string, courseId: string,
    lessonId: string | null, userId: string,
  ): Promise<boolean> {
    const access = await this.roles.resolve(tenantId, userId);
    if (!access.roles.includes('STAFF_MEMBER')) return false;

    const course = await this.db.getRepository(Course).findOne({
      where: { tenantId, id: courseId },
    });
    if (!course) return false;
    if (course.responsibleTrainerId === userId) return true;

    const courseTrainer = await this.db.getRepository(CourseTrainer).findOne({
      where: { tenantId, courseId, userId },
    });
    if (courseTrainer) return true;

    if (!lessonId) return false;
    const lessonTrainer = await this.db.getRepository(LessonTrainer).findOne({
      where: { tenantId, courseId, lessonId, userId },
    });
    return !!lessonTrainer;
  }

  private async owner(
    tenantId: string, userId: string,
  ): Promise<boolean> {
    const access = await this.roles.resolve(tenantId, userId);
    return access.roles.includes('BUSINESS_OWNER');
  }

  private async canRead(
    message: CourseMessage, userId: string,
  ): Promise<boolean> {
    if (await this.owner(message.tenantId, userId)) return true;

    const trainer = await this.trainerAccess(
      message.tenantId, message.courseId, message.lessonId, userId,
    );
    if (trainer) {
      return message.status === 'PUBLISHED' ||
        message.authorUserId === userId;
    }

    if (message.status !== 'PUBLISHED') return false;

    const approved = await this.db.getRepository(CourseEnrollment).findOne({
      where: {
        tenantId: message.tenantId,
        courseId: message.courseId,
        userId,
        status: 'APPROVED',
      },
    });
    return !!approved;
  }

  private async canManage(
    message: CourseMessage, userId: string,
  ): Promise<boolean> {
    if (await this.owner(message.tenantId, userId)) return true;
    if (message.authorUserId !== userId) return false;
    return this.trainerAccess(
      message.tenantId, message.courseId, message.lessonId, userId,
    );
  }

  async create(
    tenantId: string, courseId: string, lessonId: string | null,
    userId: string, dto: CreateCourseMessageDto,
  ): Promise<CourseMessage> {
    await this.scope(tenantId, courseId, lessonId ?? undefined);
    if (!(await this.owner(tenantId, userId)) &&
        !(await this.trainerAccess(tenantId, courseId, lessonId, userId))) {
      throw new ForbiddenException('Message creation not permitted');
    }
    this.validate(dto.subject, dto.body);
    const repo = this.db.getRepository(CourseMessage);
    return repo.save(repo.create({
      tenantId, courseId, lessonId, authorUserId: userId,
      subject: dto.subject.trim(), body: dto.body.trim(),
      status: 'DRAFT', publishedAt: null,
    }));
  }

  async list(
    tenantId: string, courseId: string,
    lessonId: string | null, userId: string,
  ): Promise<CourseMessage[]> {
    await this.scope(tenantId, courseId, lessonId ?? undefined);
    const messages = await this.db.getRepository(CourseMessage).find({
      where: { tenantId, courseId, lessonId: lessonId ?? IsNull() },
      order: { createdAt: 'DESC' },
    });
    const result: CourseMessage[] = [];
    for (const message of messages) {
      if (await this.canRead(message, userId)) result.push(message);
    }
    return result;
  }

  private assertMessageScope(
    message: CourseMessage, lessonId: string | null,
  ): void {
    if (message.lessonId !== lessonId) {
      throw new NotFoundException("Message not found");
    }
  }

  async get(
    tenantId: string, courseId: string, messageId: string,
    userId: string,
    lessonId?: string | null,
  ): Promise<CourseMessage> {
    const message = await this.db.getRepository(CourseMessage).findOne({
      where: { tenantId, courseId, id: messageId },
    });
    if (message && lessonId !== undefined) this.assertMessageScope(message, lessonId);
    if (!message || !(await this.canRead(message, userId))) {
      throw new NotFoundException('Message not found');
    }
    return message;
  }

  async update(
    tenantId: string, courseId: string, messageId: string,
    userId: string, dto: UpdateCourseMessageDto,
    lessonId?: string | null,
  ): Promise<CourseMessage> {
    const repo = this.db.getRepository(CourseMessage);
    const message = await repo.findOne({
      where: { tenantId, courseId, id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (lessonId !== undefined) this.assertMessageScope(message, lessonId);
    if (!(await this.canManage(message, userId))) {
      throw new ForbiddenException('Message update not permitted');
    }
    const subject = dto.subject ?? message.subject;
    const body = dto.body ?? message.body;
    this.validate(subject, body);
    message.subject = subject.trim();
    message.body = body.trim();
    return repo.save(message);
  }

  async remove(
    tenantId: string, courseId: string, messageId: string,
    userId: string,
    lessonId?: string | null,
  ): Promise<void> {
    const repo = this.db.getRepository(CourseMessage);
    const message = await repo.findOne({
      where: { tenantId, courseId, id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (lessonId !== undefined) this.assertMessageScope(message, lessonId);
    if (!(await this.canManage(message, userId))) {
      throw new ForbiddenException('Message deletion not permitted');
    }
    await repo.remove(message);
  }

  private async setPublicationStatus(
    tenantId: string, courseId: string, messageId: string,
    userId: string, publish: boolean,
    lessonId?: string | null,
  ): Promise<CourseMessage> {
    const repo = this.db.getRepository(CourseMessage);
    const message = await repo.findOne({
      where: { tenantId, courseId, id: messageId },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (lessonId !== undefined) this.assertMessageScope(message, lessonId);
    if (!(await this.canManage(message, userId))) {
      throw new ForbiddenException('Message publication not permitted');
    }

    const target = publish ? 'PUBLISHED' : 'DRAFT';

    await repo.createQueryBuilder()
      .update(CourseMessage)
      .set({
        status: target,
        publishedAt: publish ? new Date() : null,
      })
      .where('id = :messageId', { messageId })
      .andWhere('tenant_id = :tenantId', { tenantId })
      .andWhere('course_id = :courseId', { courseId })
      .andWhere('lesson_id IS NOT DISTINCT FROM :lessonId', { lessonId: lessonId ?? null })
      .andWhere('status <> :target', { target })
      .execute();

    return this.get(tenantId, courseId, messageId, userId, lessonId);
  }

  async publish(
    tenantId: string, courseId: string, messageId: string,
    userId: string,
    lessonId?: string | null,
  ): Promise<CourseMessage> {
    return this.setPublicationStatus(
      tenantId, courseId, messageId, userId, true, lessonId,
    );
  }

  async withdrawPublication(
    tenantId: string, courseId: string, messageId: string,
    userId: string,
    lessonId?: string | null,
  ): Promise<CourseMessage> {
    return this.setPublicationStatus(
      tenantId, courseId, messageId, userId, false, lessonId,
    );
  }

  private validate(subject: string, body: string): void {
    if (!subject?.trim() || !body?.trim() ||
        subject.length > 150 || body.length > 5000) {
      throw new BadRequestException('Invalid message content');
    }
  }
}
