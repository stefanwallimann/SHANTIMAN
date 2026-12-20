import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CoursesService } from './courses.service.js';
import type { Course } from './entities/course.entity.js';
import type { CourseScheduleEntry } from './entities/course-schedule-entry.entity.js';
import type { UpdateCourseDto } from './dto/update-course.dto.js';

const tenantId = 'tenant-a';
const courseId = 'course-a';
const date = '2028-02-29';
function course(): Course {
  return { id: courseId, tenantId, title: 'Yoga', description: 'Details',
    courseContents: ['YOGA'], participantFocus: ['EVERYONE'], courseType: 'RECURRING',
    isPublished: false, startDate: '2028-02-01', endDate: '2028-03-31',
    executionDate: null, weekdays: null, startTime: null, endTime: null,
    durationMinutes: 60 } as Course;
}
function dto(entries?: unknown): UpdateCourseDto {
  return { title: 'Yoga', description: 'Details', courseContents: ['YOGA'],
    participantFocus: ['EVERYONE'], courseType: 'RECURRING', isPublished: false,
    ...(entries === undefined ? {} : { scheduleEntries: entries }),
  } as UpdateCourseDto;
}
function setup(initial: CourseScheduleEntry[] = []) {
  let rows = initial.map(x => ({ ...x }));
  let savedCourse = course();
  const courseRepo = {
    findOne: vi.fn(async ({where}: {where: {id: string; tenantId: string}}) =>
      where.id === courseId && where.tenantId === tenantId ? { ...savedCourse } : null),
    save: vi.fn(async (c: Course) => { savedCourse = { ...c }; return c; }),
  };
  const scheduleRepo = {
    find: vi.fn(async () => rows.map(x => ({...x}))),
    create: vi.fn((x: Partial<CourseScheduleEntry>) => ({...x} as CourseScheduleEntry)),
    remove: vi.fn(async (items: CourseScheduleEntry[]) => {
      rows = rows.filter(x => !items.some(y => y.id === x.id)); return items;
    }),
    save: vi.fn(async (items: CourseScheduleEntry[]) => {
      for (const item of items) {
        const index = rows.findIndex(x => x.id === item.id && !!item.id);
        if (index >= 0) rows[index] = {...item};
        else rows.push({...item, id: item.id ?? `new-${rows.length}`} as CourseScheduleEntry);
      }
      return items;
    }),
  };
  const dataSource = {
    transaction: vi.fn(async (fn: (manager: unknown) => Promise<unknown>) => {
      const oldRows = rows.map(x => ({...x})); const oldCourse = {...savedCourse};
      try { return await fn({ getRepository: (entity: {name: string}) =>
        entity.name === 'Course' ? courseRepo : scheduleRepo }); }
      catch (error) { rows = oldRows; savedCourse = oldCourse; throw error; }
    }),
  };
  const legacy = { findOne: vi.fn(async () => ({...savedCourse})), save: vi.fn() };
  const service = new CoursesService(legacy as never, dataSource as never);
  return {service, dataSource, courseRepo, scheduleRepo, legacy, rows: () => rows};
}
const entry = (id?: string) => ({ ...(id ? {id} : {}), executionDate: date, startTime: '18:15', durationMinutes: 75 });
const existing = {id: '550e8400-e29b-41d4-a716-446655440000', tenantId, courseId,
  executionDate: date, startTime: '18:15', durationMinutes: 60} as CourseScheduleEntry;

describe('F6-C3-C2-B2 transactional schedule path', () => {
  it('creates a new entry inside transaction', async () => {
    const x=setup(); await x.service.update(courseId,tenantId,dto([entry()]));
    expect(x.dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(x.scheduleRepo.save).toHaveBeenCalledTimes(1);
    expect(x.rows()).toHaveLength(1);
    expect(x.legacy.save).not.toHaveBeenCalled();
  });
  it('updates existing entry without removing it', async () => {
    const x=setup([existing]); await x.service.update(courseId,tenantId,dto([{...entry(existing.id),durationMinutes:90}]));
    expect(x.rows()).toHaveLength(1); expect(x.rows()[0].durationMinutes).toBe(90);
  });
  it('removes omitted entries for explicit empty list', async () => {
    const x=setup([existing]); await x.service.update(courseId,tenantId,dto([]));
    expect(x.rows()).toHaveLength(0); expect(x.scheduleRepo.remove).toHaveBeenCalledTimes(1);
  });
  it('rejects foreign entry ID before any write', async () => {
    const x=setup(); await expect(x.service.update(courseId,tenantId,dto([entry(existing.id)]))).rejects.toThrow(BadRequestException);
    expect(x.courseRepo.save).not.toHaveBeenCalled(); expect(x.scheduleRepo.save).not.toHaveBeenCalled();
  });
  it('rejects duplicate entry IDs', async () => {
    const x=setup([existing]); await expect(x.service.update(courseId,tenantId,dto([entry(existing.id), {...entry(existing.id),startTime:'19:00'}]))).rejects.toThrow(BadRequestException);
    expect(x.rows()).toHaveLength(1);
  });
  it('rejects duplicate slots', async () => {
    const x=setup(); await expect(x.service.update(courseId,tenantId,dto([entry(),entry()]))).rejects.toThrow(BadRequestException);
    expect(x.rows()).toHaveLength(0);
  });
  it('rejects course type change', async () => {
    const x=setup(); await expect(x.service.update(courseId,tenantId,{...dto([]),courseType:'SINGLE'})).rejects.toThrow(ConflictException);
    expect(x.scheduleRepo.save).not.toHaveBeenCalled();
  });
  it('rejects wrong tenant', async () => {
    const x=setup(); await expect(x.service.update(courseId,'tenant-b',dto([]))).rejects.toThrow(NotFoundException);
    expect(x.scheduleRepo.save).not.toHaveBeenCalled();
  });
  it('rolls back mock state if course save fails after schedule write', async () => {
    const x=setup([existing]); x.courseRepo.save.mockRejectedValueOnce(new Error('simulated failure'));
    await expect(x.service.update(courseId,tenantId,dto([]))).rejects.toThrow('simulated failure');
    expect(x.rows()).toHaveLength(1);
  });
  it('allows publication with a valid schedule', async () => {
    const x=setup(); const saved=await x.service.update(courseId,tenantId,{...dto([entry()]),isPublished:true});
    expect(saved.isPublished).toBe(true);
    expect(x.rows()).toHaveLength(1);
    expect(x.dataSource.transaction).toHaveBeenCalledTimes(1);
  });
  it('rejects publication with an empty schedule', async () => {
    const x=setup();
    await expect(x.service.update(courseId,tenantId,{...dto([]),isPublished:true})).rejects.toThrow(BadRequestException);
    expect(x.courseRepo.save).not.toHaveBeenCalled();
  });
  it('uses transaction and preserves existing entries when list omitted', async () => {
    const x=setup([existing]); await x.service.update(courseId,tenantId,dto());
    expect(x.dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(x.rows()).toHaveLength(1);
    expect(x.scheduleRepo.remove).not.toHaveBeenCalled();
  });
  it('rejects publishing without a list if no existing entries', async () => {
    const x=setup();
    await expect(x.service.update(courseId,tenantId,{...dto(),isPublished:true})).rejects.toThrow(BadRequestException);
  });
});
