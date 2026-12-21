import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';

import { DataSource, Repository } from 'typeorm';

import { Course } from './entities/course.entity.js';
import { CourseScheduleEntry } from './entities/course-schedule-entry.entity.js';

import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';
import { validateCoursePublication } from './course-publication.validation.js';
import { validateRecurringSchedule } from './course-schedule.validation.js';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly coursesRepository: Repository<Course>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  // F6-C3-C2-A: infrastructure only. Not called until atomic persistence is installed.
  private async withCourseTransaction<T>(
    operation: (
      courseRepository: Repository<Course>,
      scheduleRepository: Repository<CourseScheduleEntry>,
    ) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction(async (manager) => {
      const courseRepository = manager.getRepository(Course);
      const scheduleRepository = manager.getRepository(CourseScheduleEntry);
      return operation(courseRepository, scheduleRepository);
    });
  }

  // Explicit schedule lists are full replacements. All operations use transaction repositories.
  private async replaceScheduleEntries(
    course: Course,
    proposed: NonNullable<CreateCourseDto['scheduleEntries']>,
    scheduleRepository: Repository<CourseScheduleEntry>,
  ): Promise<void> {
    validateRecurringSchedule({
      tenantId: course.tenantId, courseId: course.id,
      courseType: course.courseType,
      startDate: course.startDate, endDate: course.endDate,
    }, proposed, false);
    const existing = await scheduleRepository.find({
      where: { tenantId: course.tenantId, courseId: course.id },
    });
    const byId = new Map(existing.map((entry) => [entry.id, entry]));
    const used = new Set<string>();
    const desired: CourseScheduleEntry[] = [];
    for (const input of proposed) {
      if (input.id) {
        if (used.has(input.id)) throw new BadRequestException('Duplicate schedule ID');
        used.add(input.id);
        const row = byId.get(input.id);
        if (!row) throw new BadRequestException('Schedule entry does not belong to this course');
        row.executionDate = input.executionDate;
        row.startTime = input.startTime;
        row.durationMinutes = input.durationMinutes;
        desired.push(row);
      } else {
        desired.push(scheduleRepository.create({
          tenantId: course.tenantId, courseId: course.id,
          executionDate: input.executionDate,
          startTime: input.startTime,
          durationMinutes: input.durationMinutes,
        }));
      }
    }
    // Delete obsolete rows first to avoid temporary unique-slot collisions.
    const obsolete = existing.filter((entry) => !used.has(entry.id));
    if (obsolete.length) await scheduleRepository.remove(obsolete);
    if (desired.length) await scheduleRepository.save(desired);
  }

  async findByTenant(tenantId: string) {
    return this.coursesRepository.find({
      where: {
        tenantId,
      },
      order: {
        title: 'ASC',
      },
    });
  }

  async findOne(id: string, tenantId: string) {
    const course = await this.coursesRepository.findOne({
      where: { id, tenantId },
    });
    if (!course) return null;
    if (course.courseType !== 'RECURRING') {
      return { ...course, scheduleEntries: [] };
    }
    const entries = await this.dataSource.getRepository(CourseScheduleEntry).find({
      where: { tenantId, courseId: id },
      order: { executionDate: 'ASC', startTime: 'ASC', id: 'ASC' },
    });
    return {
      ...course,
      scheduleEntries: entries.map((entry) => ({
        id: entry.id,
        executionDate: entry.executionDate,
        startTime: entry.startTime,
        durationMinutes: entry.durationMinutes,
      })),
    };
  }

  async update(id: string, tenantId: string, dto: UpdateCourseDto) {
    // RECURRING always uses the transactional path, even without a supplied list.
    if (dto.courseType === 'RECURRING') {
      const proposed = dto.scheduleEntries;
      return this.withCourseTransaction(async (courseRepo, scheduleRepo) => {
        const course = await courseRepo.findOne({
          where: { id, tenantId }, lock: { mode: 'pessimistic_write' },
        });
        if (!course) throw new NotFoundException('Course not found');
        if (course.courseType !== dto.courseType) {
          throw new ConflictException('courseType cannot be changed after creation');
        }
        course.title = dto.title.trim();
        course.description = dto.description.trim();
        course.courseContents = dto.courseContents;
        course.participantFocus = dto.participantFocus;
        course.isPublished = dto.isPublished;
        if (dto.startDate !== undefined) course.startDate = dto.startDate;
        if (dto.endDate !== undefined) course.endDate = dto.endDate;
        if (dto.executionDate !== undefined) course.executionDate = dto.executionDate;
        if (dto.weekdays !== undefined) course.weekdays = dto.weekdays;
        if (dto.startTime !== undefined) course.startTime = dto.startTime;
        if (dto.endTime !== undefined) course.endTime = dto.endTime;
        if (dto.durationMinutes != null) course.durationMinutes = dto.durationMinutes;
        validateCoursePublication(course, true, true);
        const existing = await scheduleRepo.find({ where: { tenantId, courseId: id } });
        const finalEntries = proposed === undefined ? existing : proposed;
        validateRecurringSchedule({ tenantId, courseId: id,
          courseType: course.courseType, startDate: course.startDate,
          endDate: course.endDate }, finalEntries, course.isPublished);
        if (proposed !== undefined) {
          await this.replaceScheduleEntries(course, proposed, scheduleRepo);
        }
        return courseRepo.save(course);
      });
    }
    const scheduleEntries = dto.scheduleEntries;
    if (scheduleEntries !== undefined) {
      return this.withCourseTransaction(async (courseRepo, scheduleRepo) => {
        const course = await courseRepo.findOne({
          where: { id, tenantId }, lock: { mode: 'pessimistic_write' },
        });
        if (!course) throw new NotFoundException('Course not found');
        if (course.courseType !== dto.courseType) {
          throw new ConflictException('courseType cannot be changed after creation');
        }
        if (course.courseType !== 'RECURRING') {
          throw new BadRequestException('Schedule entries require RECURRING course type');
        }
        if (dto.isPublished) {
          throw new BadRequestException('Recurring publication unavailable until F6-C3-D');
        }
        course.title = dto.title.trim();
        course.description = dto.description.trim();
        course.courseContents = dto.courseContents;
        course.participantFocus = dto.participantFocus;
        course.isPublished = false;
        if (dto.startDate !== undefined) course.startDate = dto.startDate;
        if (dto.endDate !== undefined) course.endDate = dto.endDate;
        if (dto.executionDate !== undefined) course.executionDate = dto.executionDate;
        if (dto.weekdays !== undefined) course.weekdays = dto.weekdays;
        if (dto.startTime !== undefined) course.startTime = dto.startTime;
        if (dto.endTime !== undefined) course.endTime = dto.endTime;
        if (dto.durationMinutes != null) course.durationMinutes = dto.durationMinutes;
        validateCoursePublication(course, true);
        validateRecurringSchedule({ tenantId, courseId: id,
          courseType: course.courseType, startDate: course.startDate,
          endDate: course.endDate }, scheduleEntries, false);
        await this.replaceScheduleEntries(course, scheduleEntries, scheduleRepo);
        return courseRepo.save(course);
      });
    }
    const course = await this.coursesRepository.findOne({
      where: { id, tenantId },
    });
    if (!course) throw new NotFoundException('Course not found');
    // A persisted course type is immutable, even for direct API calls.
    if (dto.courseType !== course.courseType) {
      throw new ConflictException(
        'courseType cannot be changed after creation',
      );
    }
    const wasPublished = course.isPublished;
    course.title = dto.title.trim();
    course.description = dto.description.trim();
    course.courseContents = dto.courseContents;
    course.participantFocus = dto.participantFocus;
    course.isPublished = dto.isPublished;
    // Explicit null clears a value; omitted fields preserve existing values.
    if (dto.startDate !== undefined) course.startDate = dto.startDate;
    if (dto.endDate !== undefined) course.endDate = dto.endDate;
    if (dto.executionDate !== undefined)
      course.executionDate = dto.executionDate;
    if (dto.weekdays !== undefined) course.weekdays = dto.weekdays;
    if (dto.startTime !== undefined) course.startTime = dto.startTime;
    if (dto.endTime !== undefined) course.endTime = dto.endTime;
    if (dto.durationMinutes !== undefined && dto.durationMinutes !== null) {
      course.durationMinutes = dto.durationMinutes;
    }
    validateCoursePublication(
      course,
      wasPublished || dto.durationMinutes != null,
    );
    return this.coursesRepository.save(course);
  }

  async create(
    createCourseDto: CreateCourseDto,
    tenantId: string,
    actorUserId: string,
  ) {
    // Create a RECURRING course and its initial schedule in one transaction.
    if (createCourseDto.courseType === 'RECURRING') {
      const proposed = createCourseDto.scheduleEntries ?? [];
      return this.withCourseTransaction(async (courseRepo, scheduleRepo) => {
        const course = courseRepo.create({
          title: createCourseDto.title.trim(),
          description: createCourseDto.description.trim(),
          courseContents: createCourseDto.courseContents,
          participantFocus: createCourseDto.participantFocus,
          courseType: 'RECURRING', isPublished: createCourseDto.isPublished,
          tenantId, createdByUserId: actorUserId, startDate: createCourseDto.startDate ?? null,
          endDate: createCourseDto.endDate ?? null,
          executionDate: createCourseDto.executionDate ?? null,
          weekdays: createCourseDto.weekdays ?? null,
          startTime: createCourseDto.startTime ?? null,
          endTime: createCourseDto.endTime ?? null,
          ...(createCourseDto.durationMinutes == null ? {} : {
            durationMinutes: createCourseDto.durationMinutes,
          }),
        });
        validateCoursePublication(course, createCourseDto.durationMinutes != null, true);
        // Validate before any write. New entries have no server-generated course ID yet.
        validateRecurringSchedule({ tenantId, courseId: '', courseType: 'RECURRING',
          startDate: course.startDate, endDate: course.endDate },
          proposed, course.isPublished);
        const saved = await courseRepo.save(course);
        if (proposed.length) await this.replaceScheduleEntries(saved, proposed, scheduleRepo);
        return saved;
      });
    }
    if (createCourseDto.scheduleEntries !== undefined) {
      if (createCourseDto.courseType !== 'RECURRING') {
        throw new BadRequestException('Schedule entries require RECURRING course type');
      }
      if (createCourseDto.isPublished) {
        throw new BadRequestException('Recurring publication unavailable until F6-C3-D');
      }
      return this.withCourseTransaction(async (courseRepo, scheduleRepo) => {
        const course = courseRepo.create({
          title: createCourseDto.title.trim(),
          description: createCourseDto.description.trim(),
          courseContents: createCourseDto.courseContents,
          participantFocus: createCourseDto.participantFocus,
          courseType: createCourseDto.courseType,
          isPublished: false, tenantId, createdByUserId: actorUserId,
          startDate: createCourseDto.startDate ?? null,
          endDate: createCourseDto.endDate ?? null,
          executionDate: createCourseDto.executionDate ?? null,
          weekdays: createCourseDto.weekdays ?? null,
          startTime: createCourseDto.startTime ?? null,
          endTime: createCourseDto.endTime ?? null,
          ...(createCourseDto.durationMinutes == null ? {} : {
            durationMinutes: createCourseDto.durationMinutes,
          }),
        });
        validateCoursePublication(course, createCourseDto.durationMinutes != null);
        const saved = await courseRepo.save(course);
        await this.replaceScheduleEntries(saved, createCourseDto.scheduleEntries!, scheduleRepo);
        return saved;
      });
    }
    const course = this.coursesRepository.create({
      title: createCourseDto.title.trim(),
      description: createCourseDto.description.trim(),
      courseContents: createCourseDto.courseContents,
      participantFocus: createCourseDto.participantFocus,
      courseType: createCourseDto.courseType,
      isPublished: createCourseDto.isPublished,
      startDate: createCourseDto.startDate ?? null,
      endDate: createCourseDto.endDate ?? null,
      executionDate: createCourseDto.executionDate ?? null,
      weekdays: createCourseDto.weekdays ?? null,
      startTime: createCourseDto.startTime ?? null,
      endTime: createCourseDto.endTime ?? null,
      ...(createCourseDto.durationMinutes == null
        ? {}
        : { durationMinutes: createCourseDto.durationMinutes }),
      tenantId,
      createdByUserId: actorUserId,
    });

    validateCoursePublication(course, createCourseDto.durationMinutes != null);
    return this.coursesRepository.save(course);
  }
}
