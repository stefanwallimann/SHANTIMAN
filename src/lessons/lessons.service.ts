import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Lesson } from './entities/lesson.entity.js';
import { CoursesService } from '../courses/courses.service.js';
import { CreateLessonDto } from './dto/create-lesson.dto.js';
import { UpdateLessonDto } from './dto/update-lesson.dto.js';
import { assertLessonStatusTransition, LessonStatus } from './lesson-status.rules.js';

@Injectable()
export class LessonsService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessons: Repository<Lesson>,
    private readonly coursesService: CoursesService,
  ) {}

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

    return this.lessons.save(lesson);
  }

  async findAll(
    tenantId: string,
    courseId: string,
  ): Promise<Lesson[]> {
    await this.coursesService.findOne(tenantId, courseId);

    return this.lessons.find({
      where: { tenantId, courseId },
      order: { startsAt: "ASC" },
    });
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
    await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

    const lesson = await this.findOne(tenantId, courseId, lessonId);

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

    return this.lessons.save(lesson);
  }

  async changeStatus(
    tenantId: string,
    courseId: string,
    lessonId: string,
    actorUserId: string,
    nextStatus: LessonStatus,
  ): Promise<Lesson> {
    const course = await this.coursesService.assertCanManageCourse(
      tenantId, courseId, actorUserId,
    );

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

    lesson.status = nextStatus;
    return this.lessons.save(lesson);
  }
}
