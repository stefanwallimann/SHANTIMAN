import {
  Injectable, ForbiddenException, NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DataSource, In, IsNull } from 'typeorm';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';
import { Course } from '../courses/entities/course.entity.js';
import { CourseTrainer } from '../courses/entities/course-trainer.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { Lesson } from '../lessons/entities/lesson.entity.js';
import { User } from '../users/entities/user.entity.js';
import { notifyMessagePublished } from '../notifications/course-notifications.js';
import { CourseMessage } from './entities/course-message.entity.js';
import { CreateCourseMessageDto } from './dto/create-course-message.dto.js';
import { UpdateCourseMessageDto } from './dto/update-course-message.dto.js';

type MessageAccess = 'OWNER' | 'TRAINER' | 'MEMBER' | null;

export type CourseMessageView = CourseMessage & {
  authorName: string | null;
  canManage: boolean;
};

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

  /** OWNER manages everything, TRAINER own messages, MEMBER reads. */
  private async access(
    tenantId: string, courseId: string, userId: string,
  ): Promise<MessageAccess> {
    const { roles, permissions } = await this.roles.resolve(tenantId, userId);
    if (roles.includes('BUSINESS_OWNER')) return 'OWNER';

    const course = await this.db.getRepository(Course).findOne({
      where: { tenantId, id: courseId },
    });
    if (!course) return null;

    if (roles.includes('STAFF_MEMBER')) {
      if (permissions.includes('courses.manage_studio') ||
          course.responsibleTrainerId === userId) return 'TRAINER';

      const courseTrainer = await this.db.getRepository(CourseTrainer).findOne({
        where: { tenantId, courseId, userId },
      });
      if (courseTrainer) return 'TRAINER';
    }

    // Members do not see draft courses, not even as participants.
    if (course.status === 'DRAFT') return null;

    const approved = await this.db.getRepository(CourseEnrollment).findOne({
      where: { tenantId, courseId, userId, status: 'APPROVED' },
    });
    return approved ? 'MEMBER' : null;
  }

  private async readable(
    messages: CourseMessage[], access: MessageAccess, userId: string,
  ): Promise<CourseMessage[]> {
    if (access === null) return [];
    if (access === 'OWNER') return messages;

    const visible = messages.filter(message =>
      message.status === 'PUBLISHED' ||
      (access === 'TRAINER' && message.authorUserId === userId));
    if (access === 'TRAINER') return visible;

    const lessonIds = [
      ...new Set(visible.flatMap(({ lessonId }) => lessonId ?? [])),
    ];
    if (lessonIds.length === 0) return visible;

    const drafts = await this.db.getRepository(Lesson).find({
      select: { id: true },
      where: { id: In(lessonIds), status: 'DRAFT' },
    });
    const draftIds = new Set(drafts.map(({ id }) => id));
    return visible.filter(({ lessonId }) => !lessonId || !draftIds.has(lessonId));
  }

  private async canRead(
    message: CourseMessage, userId: string,
  ): Promise<boolean> {
    const access = await this.access(
      message.tenantId, message.courseId, userId,
    );
    return (await this.readable([message], access, userId)).length === 1;
  }

  private mayManage(
    message: CourseMessage, access: MessageAccess, userId: string,
  ): boolean {
    return access === 'OWNER' ||
      (access === 'TRAINER' && message.authorUserId === userId);
  }

  private async canManage(
    message: CourseMessage, userId: string,
  ): Promise<boolean> {
    return this.mayManage(
      message,
      await this.access(message.tenantId, message.courseId, userId),
      userId,
    );
  }

  async create(
    tenantId: string, courseId: string, lessonId: string | null,
    userId: string, dto: CreateCourseMessageDto,
  ): Promise<CourseMessage> {
    await this.scope(tenantId, courseId, lessonId ?? undefined);
    const access = await this.access(tenantId, courseId, userId);
    if (access !== 'OWNER' && access !== 'TRAINER') {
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
    const access = await this.access(tenantId, courseId, userId);
    return this.readable(messages, access, userId);
  }

  /** Course and lesson messages together, newest first. */
  async listAll(
    tenantId: string, courseId: string, userId: string,
  ): Promise<CourseMessageView[]> {
    await this.scope(tenantId, courseId);
    const access = await this.access(tenantId, courseId, userId);
    if (access === null) return [];

    const messages = await this.readable(
      await this.db.getRepository(CourseMessage).find({
        where: { tenantId, courseId },
        order: { createdAt: 'DESC' },
      }),
      access, userId,
    );
    const authors = messages.length === 0
      ? []
      : await this.db.getRepository(User).find({
        select: { id: true, firstName: true, lastName: true },
        where: { id: In(messages.map(({ authorUserId }) => authorUserId)) },
      });
    const names = new Map(
      authors.map(user => [user.id, `${user.firstName} ${user.lastName}`]),
    );

    return messages.map(message => ({
      ...message,
      authorName: names.get(message.authorUserId) ?? null,
      canManage: this.mayManage(message, access, userId),
    }));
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

    await this.db.transaction(async manager => {
      const result = await manager.getRepository(CourseMessage)
        .createQueryBuilder()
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

      // Publishing twice changes nothing and must not notify again.
      if (!publish || result.affected !== 1) return;
      const course = await manager.getRepository(Course).findOneOrFail({
        where: { tenantId, id: courseId },
      });
      await notifyMessagePublished(manager, course, message, userId);
    });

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
