import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { validateRecurringSchedule, type ScheduleBounds, type ScheduleEntryInput } from './course-schedule.validation.js';

const bounds: ScheduleBounds = {
  tenantId: 'tenant-a', courseId: 'course-a', courseType: 'RECURRING',
  startDate: '2028-02-01', endDate: '2028-03-31',
};
const entry: ScheduleEntryInput = {
  executionDate: '2028-02-29', startTime: '18:17', durationMinutes: 75,
};
const valid = (entries: ScheduleEntryInput[], required = false, b = bounds) =>
  validateRecurringSchedule(b, entries, required);

describe('F6-C3-B recurring schedule validation', () => {
  it('accepts a valid leap-day entry', () => expect(() => valid([entry], true)).not.toThrow());
  it('accepts multiple distinct entries', () => expect(() => valid([entry, { ...entry, startTime: '19:21' }], true)).not.toThrow());
  it('allows empty draft', () => expect(() => valid([])).not.toThrow());
  it('rejects empty published schedule', () => expect(() => valid([], true)).toThrow(BadRequestException));
  it('rejects non recurring type', () => expect(() => valid([entry], false, { ...bounds, courseType: 'SINGLE' })).toThrow(BadRequestException));
  it('rejects missing start boundary', () => expect(() => valid([entry], false, { ...bounds, startDate: null })).toThrow(BadRequestException));
  it('rejects reversed boundaries', () => expect(() => valid([entry], false, { ...bounds, startDate: '2028-04-01' })).toThrow(BadRequestException));
  it('rejects invalid calendar date', () => expect(() => valid([{ ...entry, executionDate: '2027-02-29' }])).toThrow(BadRequestException));
  it('rejects before start', () => expect(() => valid([{ ...entry, executionDate: '2028-01-31' }])).toThrow(BadRequestException));
  it('rejects after end', () => expect(() => valid([{ ...entry, executionDate: '2028-04-01' }])).toThrow(BadRequestException));
  it('accepts period start and end', () => expect(() => valid([{ ...entry, executionDate: '2028-02-01' }, { ...entry, executionDate: '2028-03-31' }])).not.toThrow());
  it('rejects invalid hour', () => expect(() => valid([{ ...entry, startTime: '24:00' }])).toThrow(BadRequestException));
  it('rejects invalid minute', () => expect(() => valid([{ ...entry, startTime: '18:60' }])).toThrow(BadRequestException));
  it('rejects non minute precision', () => expect(() => valid([{ ...entry, startTime: '18:17:30' }])).toThrow(BadRequestException));
  it('rejects zero duration', () => expect(() => valid([{ ...entry, durationMinutes: 0 }])).toThrow(BadRequestException));
  it('rejects fractional duration', () => expect(() => valid([{ ...entry, durationMinutes: 45.5 }])).toThrow(BadRequestException));
  it('rejects duplicate slots', () => expect(() => valid([entry, { ...entry }])).toThrow(BadRequestException));
  it('rejects wrong tenant', () => expect(() => valid([{ ...entry, tenantId: 'tenant-b' }])).toThrow(BadRequestException));
  it('rejects wrong course', () => expect(() => valid([{ ...entry, courseId: 'course-b' }])).toThrow(BadRequestException));
  it('accepts matching tenant and course', () => expect(() => valid([{ ...entry, tenantId: bounds.tenantId, courseId: bounds.courseId }])).not.toThrow());
});
