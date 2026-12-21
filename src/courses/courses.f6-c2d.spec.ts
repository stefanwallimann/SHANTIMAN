import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CoursesService } from './courses.service.js';
import { validateCoursePublication } from './course-publication.validation.js';
import type { Course } from './entities/course.entity.js';
import type { CreateCourseDto } from './dto/create-course.dto.js';

const tenant = 'tenant-a';
const actorUserId = 'test-course-creator';
const otherTenant = 'tenant-b';
const id = 'course-a';

function course(overrides: Partial<Course> = {}): Course {
  return {
    id, tenantId: tenant, title: 'Yoga', description: 'Description',
    courseContents: ['YOGA'], participantFocus: ['EVERYONE'],
    courseType: 'UNLIMITED', isPublished: false, isActive: true,
    durationMinutes: 60, maxParticipants: 20, level: 'ALL_LEVELS',
    startDate: null, endDate: null, executionDate: null,
    weekdays: null, startTime: null, endTime: null,
    ...overrides,
  } as Course;
}

function dto(overrides: Partial<CreateCourseDto> = {}): CreateCourseDto {
  return {
    title: ' Yoga ', description: ' Description ', courseContents: ['YOGA'],
    participantFocus: ['EVERYONE'], courseType: 'UNLIMITED', isPublished: false,
    ...overrides,
  } as CreateCourseDto;
}

function fixture(stored: Course | null = course()) {
  const repo = {
    findOne: vi.fn().mockResolvedValue(stored),
    find: vi.fn().mockResolvedValue(stored ? [stored] : []),
    create: vi.fn((value: Partial<Course>) => course(value)),
    save: vi.fn(async (value: Course) => value),
  };
  const dataSource = {
    transaction: vi.fn(async (callback: (manager: unknown) => Promise<unknown>) => {
      const manager = { getRepository: vi.fn(() => repo) };
      return callback(manager);
    }),
  };
  const service = new CoursesService(repo as never, dataSource as never);
  return { repo, service };
}

describe('F6-C2-D: publication rules', () => {
  it('accepts incomplete draft', () => {
    expect(() => validateCoursePublication(course(), false)).not.toThrow();
  });
  it('rejects incomplete UNLIMITED publication', () => {
    expect(() => validateCoursePublication(course({ isPublished: true }), false)).toThrow(BadRequestException);
  });
  it('accepts complete UNLIMITED with explicitly entered duration', () => {
    expect(() => validateCoursePublication(course({ isPublished: true, weekdays: [1, 3], startTime: '18:35' }), true)).not.toThrow();
  });
  it('rejects implicit default duration on first publication', () => {
    expect(() => validateCoursePublication(course({ isPublished: true, weekdays: [1], startTime: '18:35' }), false)).toThrow(BadRequestException);
  });
  it('accepts LIMITED with valid period', () => {
    expect(() => validateCoursePublication(course({ courseType: 'LIMITED', isPublished: true, startDate: '2027-03-01', endDate: '2027-04-01', weekdays: [2], startTime: '09:07' }), true)).not.toThrow();
  });
  it('rejects LIMITED without end date', () => {
    expect(() => validateCoursePublication(course({ courseType: 'LIMITED', isPublished: true, startDate: '2027-03-01', weekdays: [2], startTime: '09:07' }), true)).toThrow(BadRequestException);
  });
  it('rejects invalid calendar date even in draft', () => {
    expect(() => validateCoursePublication(course({ startDate: '2027-02-29' }), false)).toThrow(BadRequestException);
  });
  it('accepts leap day', () => {
    expect(() => validateCoursePublication(course({ startDate: '2028-02-29' }), false)).not.toThrow();
  });
  it('rejects reversed date range', () => {
    expect(() => validateCoursePublication(course({ startDate: '2027-04-01', endDate: '2027-03-01' }), false)).toThrow(BadRequestException);
  });
  it('rejects duplicate weekdays', () => {
    expect(() => validateCoursePublication(course({ weekdays: [1, 1] }), false)).toThrow(BadRequestException);
  });
  it('accepts SINGLE with minute-precision end after start', () => {
    expect(() => validateCoursePublication(course({ courseType: 'SINGLE', isPublished: true, executionDate: '2027-05-10', startTime: '18:17', endTime: '19:23' }), false)).not.toThrow();
  });
  it('rejects SINGLE with end before start', () => {
    expect(() => validateCoursePublication(course({ courseType: 'SINGLE', isPublished: true, executionDate: '2027-05-10', startTime: '19:23', endTime: '18:17' }), false)).toThrow(BadRequestException);
  });
  it('rejects SINGLE without date', () => {
    expect(() => validateCoursePublication(course({ courseType: 'SINGLE', isPublished: true, startTime: '18:17', endTime: '19:23' }), false)).toThrow(BadRequestException);
  });
  it('fails closed for RECURRING publication', () => {
    expect(() => validateCoursePublication(course({ courseType: 'RECURRING', isPublished: true }), false)).toThrow(BadRequestException);
  });
});

describe('F6-C2-D: CoursesService repository isolation', () => {
  it('rejects changing persisted course type without save', async () => {
    const { repo, service } = fixture();
    await expect(service.update(id, tenant, dto({ courseType: 'SINGLE' }))).rejects.toThrow(ConflictException);
    expect(repo.save).not.toHaveBeenCalled();
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id, tenantId: tenant } });
  });
  it('allows same type and preserves omitted schedule fields', async () => {
    const stored = course({ weekdays: [1, 4], startTime: '18:45', startDate: '2027-01-01' });
    const { repo, service } = fixture(stored);
    const saved = await service.update(id, tenant, dto());
    expect(saved.weekdays).toEqual([1, 4]);
    expect(saved.startTime).toBe('18:45');
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('rejects missing or foreign tenant course', async () => {
    const { repo, service } = fixture(null);
    await expect(service.update(id, otherTenant, dto())).rejects.toThrow(NotFoundException);
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id, tenantId: otherTenant } });
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('rejects incomplete publication without save', async () => {
    const { repo, service } = fixture();
    await expect(service.update(id, tenant, dto({ isPublished: true }))).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('creates incomplete draft and retains null schedule fields', async () => {
    const { repo, service } = fixture(null);
    const result = await service.create(dto(), tenant, actorUserId);
    expect(result.createdByUserId).toBe(actorUserId);
    expect(result.startDate).toBeNull();
    expect(result.weekdays).toBeNull();
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('rejects published course with implicit default duration', async () => {
    const { repo, service } = fixture(null);
    await expect(service.create(dto({ isPublished: true, weekdays: [1], startTime: '10:05' }), tenant, actorUserId)).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('saves explicit schedule on new course', async () => {
    const { repo, service } = fixture(null);
    const result = await service.create(dto({ startDate: '2027-01-01', weekdays: [1, 3], startTime: '18:15', durationMinutes: 75 }), tenant, actorUserId);
    expect(result.weekdays).toEqual([1, 3]);
    expect(result.durationMinutes).toBe(75);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('rejects invalid schedule on edit of published course without save', async () => {
    const { repo, service } = fixture(course({ isPublished: true, weekdays: [1], startTime: '18:00' }));
    await expect(service.update(id, tenant, dto({ isPublished: true, weekdays: null }))).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
