import { ConflictException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager, In, Not } from 'typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { CoursesService } from '../courses/courses.service.js';
import { LessonAttendanceService } from './lesson-attendance.service.js';
import { LessonTrainersService } from './lesson-trainers.service.js';
import { CreateLessonDto } from './dto/create-lesson.dto.js';
import { UpdateLessonDto } from './dto/update-lesson.dto.js';
import { generateWeeklyLessonDates } from './lesson-recurrence.utils.js';
import { assertLessonStatusTransition, LessonStatus } from './lesson-status.rules.js';
import {
  notifyLessonCancelled,
  notifyLessonChanged,
  notifyReplacementReleased,
} from '../notifications/course-notifications.js';

@Injectable()
export class LessonsService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    private readonly coursesService: CoursesService,
    private readonly dataSource: DataSource,
    private readonly attendanceService: LessonAttendanceService,
    private readonly lessonTrainers: LessonTrainersService,
  ) {}

  private async saveNew(lessons: Lesson[], actorUserId: string, manager: EntityManager): Promise<Lesson[]> {
    const saved = await manager.save(Lesson, lessons);
    await this.lessonTrainers.assignDefault(
      manager, saved[0].tenantId, saved[0].courseId,
      saved.map(({ id }) => id), actorUserId,
    );
    return saved;
  }

  private async createOne(lesson: Lesson, actorUserId: string): Promise<Lesson> {
    const [saved] = await this.dataSource.transaction(
      manager => this.saveNew([lesson], actorUserId, manager),
    );
    return saved;
  }

  async create(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    dto: CreateLessonDto,
  ): Promise<Lesson> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const lesson = this.lessons.create({
      tenantId,
      courseId,
      status: "DRAFT",
      startsAt: new Date(dto.startsAt),
      locationOverride: dto.locationOverride ?? null,
      durationOverrideMinutes: dto.durationOverrideMinutes ?? null,
      capacityOverride: dto.capacityOverride ?? null,
      minimumParticipantsOverride: dto.minimumParticipantsOverride ?? null,
      registrationDeadlineOverrideMinutes:
        dto.registrationDeadlineOverrideMinutes ?? null,
      cancellationDeadlineOverrideMinutes:
        dto.cancellationDeadlineOverrideMinutes ?? null,
      isRecurrenceException: false,
    });

    return this.createOne(lesson, actorUserId);
  }

  async findAll(
    tenantId: string,
    courseId: string,
    actorUserId: string,
  ): Promise<Lesson[]> {
    await this.coursesService.findVisible(tenantId, courseId, actorUserId);

    const canViewDrafts = await this.coursesService.canViewDrafts(
      tenantId, actorUserId,
    );

    return this.lessons.find({
      where: {
        tenantId,
        courseId,
        ...(canViewDrafts ? {} : { status: Not("DRAFT") }),
      },
      order: { startsAt: "ASC" },
    });
  }

  async findVisible(
    tenantId: string,
    courseId: string,
    lessonId: string,
    actorUserId: string,
  ): Promise<Lesson> {
    await this.coursesService.findVisible(tenantId, courseId, actorUserId);
    const lesson = await this.findOne(tenantId, courseId, lessonId);

    if (
      lesson.status === "DRAFT" &&
      !(await this.coursesService.canViewDrafts(tenantId, actorUserId))
    ) {
      throw new NotFoundException("Lesson not found");
    }

    return lesson;
  }

  async findOne(
    tenantId: string,
    courseId: string,
    lessonId: string,
  ): Promise<Lesson> {
    const lesson = await this.lessons.findOne({
      where: { tenantId, courseId, id: lessonId },
    });

    if (!lesson) {
      throw new NotFoundException("Lesson not found");
    }

    return lesson;
  }

  async update(
    tenantId: string,
    courseId: string,
    lessonId: string,
    actorUserId: string,
    dto: UpdateLessonDto,
  ): Promise<Lesson> {
    const course = await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const lesson = await this.findOne(tenantId, courseId, lessonId);

    if (lesson.status === "COMPLETED") {
      throw new ConflictException("Completed lesson cannot be changed");
    }

    const before = {
      startsAt: lesson.startsAt,
      locationOverride: lesson.locationOverride,
    };

    if (dto.startsAt !== undefined) {
      lesson.startsAt = new Date(dto.startsAt);
    }

    const allowed: (keyof UpdateLessonDto)[] = [
      "locationOverride",
      "durationOverrideMinutes",
      "capacityOverride",
      "minimumParticipantsOverride",
      "registrationDeadlineOverrideMinutes",
      "cancellationDeadlineOverrideMinutes",
    ];

    for (const key of allowed) {
      if (dto[key] !== undefined) {
        (lesson as unknown as Record<string, unknown>)[key] = dto[key];
      }
    }

    if (lesson.recurrenceGroupId) {
      lesson.isRecurrenceException = true;
    }

    return this.dataSource.transaction(async manager => {
      const saved = await manager.save(Lesson, lesson);
      if (lesson.status === "SCHEDULED") {
        await notifyLessonChanged(manager, course, before, lesson, actorUserId);
      }

      return saved;
    });
  }

  async changeStatus(
    tenantId: string,
    courseId: string,
    lessonId: string,
    actorUserId: string,
    nextStatus: LessonStatus,
  ): Promise<Lesson> {
    let course;
    try {
      course = await this.coursesService.assertCanManageCourse(
        tenantId, courseId, actorUserId,
      );
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
      await this.attendanceService.assertCanRecordAttendance(
        tenantId, courseId, lessonId, actorUserId,
      );
      course = await this.coursesService.findOne(tenantId, courseId);
    }

    const lesson = await this.findOne(tenantId, courseId, lessonId);

    assertLessonStatusTransition(
      lesson.status as LessonStatus,
      nextStatus,
    );

    if (nextStatus === "COMPLETED") {
      lesson.completedAt = new Date();
      lesson.completedByUserId = actorUserId;
      lesson.completedLocation =
        lesson.locationOverride ?? course.defaultLocation;
      lesson.completedDurationMinutes =
        lesson.durationOverrideMinutes ?? course.defaultDurationMinutes;
      lesson.completedCapacity =
        lesson.capacityOverride ?? course.defaultCapacity;
    }

    const previousStatus = lesson.status;
    lesson.status = nextStatus;

    return this.dataSource.transaction(async manager => {
      const saved = await manager.save(Lesson, lesson);

      if (nextStatus === "CANCELLED") {
        await notifyLessonCancelled(manager, course, lesson, actorUserId);
      }
      if (previousStatus === "DRAFT" && lesson.replacementForLessonId) {
        const original = await this.findOne(
          tenantId, courseId, lesson.replacementForLessonId,
        );
        await notifyReplacementReleased(
          manager, course, lesson, original.startsAt, actorUserId,
        );
      }

      return saved;
    });
  }

  async createWeeklySeries(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    dto: CreateLessonDto,
    count: number,
  ): Promise<Lesson[]> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    return this.dataSource.transaction(async (manager) => {
      const tenants: Array<{ timezone: string }> = await manager.query(
        `SELECT timezone FROM tenants WHERE id = $1`,
        [tenantId],
      );

      if (tenants.length !== 1) {
        throw new NotFoundException("Studio not found");
      }

      const dates = generateWeeklyLessonDates(
        new Date(dto.startsAt),
        tenants[0].timezone,
        count,
      );

      const groupId = randomUUID();

      const lessons = dates.map(startsAt =>
        manager.create(Lesson, {
          tenantId,
          courseId,
          startsAt,
          status: "DRAFT",
          recurrenceGroupId: groupId,
          isRecurrenceException: false,
          locationOverride: dto.locationOverride ?? null,
          durationOverrideMinutes: dto.durationOverrideMinutes ?? null,
          capacityOverride: dto.capacityOverride ?? null,
          minimumParticipantsOverride:
            dto.minimumParticipantsOverride ?? null,
          registrationDeadlineOverrideMinutes:
            dto.registrationDeadlineOverrideMinutes ?? null,
          cancellationDeadlineOverrideMinutes:
            dto.cancellationDeadlineOverrideMinutes ?? null,
        }),
      );

      return this.saveNew(lessons, actorUserId, manager);
    });
  }

  /** Releases every DRAFT lesson of the series, including edited ones. */
  async releaseSeries(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    recurrenceGroupId: string,
  ): Promise<number> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const result = await this.lessons.update(
      { tenantId, courseId, recurrenceGroupId, status: "DRAFT" },
      { status: "SCHEDULED" },
    );

    return result.affected ?? 0;
  }

  async updateSeries(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    recurrenceGroupId: string,
    dto: UpdateLessonDto,
  ): Promise<number> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const allowed = [
      "locationOverride",
      "durationOverrideMinutes",
      "capacityOverride",
      "minimumParticipantsOverride",
      "registrationDeadlineOverrideMinutes",
      "cancellationDeadlineOverrideMinutes",
    ] as const;

    const values: Record<string, unknown> = {};

    for (const key of allowed) {
      if (dto[key] !== undefined) {
        values[key] = dto[key];
      }
    }

    if (Object.keys(values).length === 0) {
      return 0;
    }

    return this.dataSource.transaction(async manager => {
      const result = await manager.update(
        Lesson,
        {
          tenantId,
          courseId,
          recurrenceGroupId,
          isRecurrenceException: false,
          status: "DRAFT",
        },
        values,
      );

      return result.affected ?? 0;
    });
  }

  async updateSelectedSeriesLessons(
    tenantId: string,
    courseId: string,
    actorUserId: string,
    recurrenceGroupId: string,
    lessonIds: string[],
    dto: UpdateLessonDto,
  ): Promise<number> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    if (lessonIds.length === 0) {
      return 0;
    }

    const allowed = [
      "locationOverride",
      "durationOverrideMinutes",
      "capacityOverride",
      "minimumParticipantsOverride",
      "registrationDeadlineOverrideMinutes",
      "cancellationDeadlineOverrideMinutes",
    ] as const;

    const values: Record<string, unknown> = {};

    for (const key of allowed) {
      if (dto[key] !== undefined) {
        values[key] = dto[key];
      }
    }

    if (Object.keys(values).length === 0) {
      return 0;
    }

    return this.dataSource.transaction(async manager => {
      const result = await manager.update(
        Lesson,
        {
          tenantId,
          courseId,
          recurrenceGroupId,
          id: In(lessonIds),
          isRecurrenceException: false,
          status: "DRAFT",
        },
        values,
      );

      return result.affected ?? 0;
    });
  }

  async createReplacementLesson(
    tenantId: string,
    courseId: string,
    originalLessonId: string,
    actorUserId: string,
    dto: CreateLessonDto,
  ): Promise<Lesson> {
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const original = await this.findOne(tenantId, courseId, originalLessonId);

    if (original.status !== "CANCELLED") {
      throw new ConflictException("Only a cancelled lesson can be replaced");
    }

    const replacement = this.lessons.create({
      tenantId,
      courseId,
      status: "DRAFT",
      startsAt: new Date(dto.startsAt),
      replacementForLessonId: originalLessonId,
      recurrenceGroupId: null,
      isRecurrenceException: false,
      locationOverride: dto.locationOverride ?? null,
      durationOverrideMinutes: dto.durationOverrideMinutes ?? null,
      capacityOverride: dto.capacityOverride ?? null,
      minimumParticipantsOverride:
        dto.minimumParticipantsOverride ?? null,
      registrationDeadlineOverrideMinutes:
        dto.registrationDeadlineOverrideMinutes ?? null,
      cancellationDeadlineOverrideMinutes:
        dto.cancellationDeadlineOverrideMinutes ?? null,
    });

    return this.createOne(replacement, actorUserId);
  }
}
