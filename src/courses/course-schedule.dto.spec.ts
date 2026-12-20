import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCourseDto } from './dto/create-course.dto.js';

const base = {
  title: 'Pilates', description: 'Description', courseContents: ['PILATES'],
  participantFocus: ['ADULTS'], courseType: 'RECURRING', isPublished: false,
};
const entry = { executionDate: '2027-03-03', startTime: '18:15', durationMinutes: 75 };
async function errors(patch: Record<string, unknown>) {
  const dto = plainToInstance(CreateCourseDto, { ...base, ...patch });
  return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
}

describe('F6-C3-C1 nested schedule DTO', () => {
  it('accepts omitted scheduleEntries', async () => expect(await errors({})).toHaveLength(0));
  it('accepts an empty array', async () => expect(await errors({ scheduleEntries: [] })).toHaveLength(0));
  it('rejects null', async () => expect(await errors({ scheduleEntries: null })).not.toHaveLength(0));
  it('rejects non-array', async () => expect(await errors({ scheduleEntries: {} })).not.toHaveLength(0));
  it('accepts a new entry without id', async () => expect(await errors({ scheduleEntries: [entry] })).toHaveLength(0));
  it('accepts existing v4 UUID', async () => expect(await errors({ scheduleEntries: [{ ...entry, id: '550e8400-e29b-41d4-a716-446655440000' }] })).toHaveLength(0));
  it('rejects null id', async () => expect(await errors({ scheduleEntries: [{ ...entry, id: null }] })).not.toHaveLength(0));
  it('rejects malformed id', async () => expect(await errors({ scheduleEntries: [{ ...entry, id: 'not-a-uuid' }] })).not.toHaveLength(0));
  it('rejects missing executionDate', async () => expect(await errors({ scheduleEntries: [{ startTime: '18:15', durationMinutes: 75 }] })).not.toHaveLength(0));
  it('rejects malformed executionDate', async () => expect(await errors({ scheduleEntries: [{ ...entry, executionDate: '03.03.2027' }] })).not.toHaveLength(0));
  it('rejects invalid hour', async () => expect(await errors({ scheduleEntries: [{ ...entry, startTime: '24:00' }] })).not.toHaveLength(0));
  it('rejects seconds', async () => expect(await errors({ scheduleEntries: [{ ...entry, startTime: '18:15:30' }] })).not.toHaveLength(0));
  it('rejects zero duration', async () => expect(await errors({ scheduleEntries: [{ ...entry, durationMinutes: 0 }] })).not.toHaveLength(0));
  it('rejects fractional duration', async () => expect(await errors({ scheduleEntries: [{ ...entry, durationMinutes: 45.5 }] })).not.toHaveLength(0));
  it('rejects client tenantId', async () => expect(await errors({ scheduleEntries: [{ ...entry, tenantId: 'other' }] })).not.toHaveLength(0));
  it('rejects client courseId', async () => expect(await errors({ scheduleEntries: [{ ...entry, courseId: 'other' }] })).not.toHaveLength(0));
  it('rejects client createdAt', async () => expect(await errors({ scheduleEntries: [{ ...entry, createdAt: '2027-01-01' }] })).not.toHaveLength(0));
  it('rejects null list member', async () => expect(await errors({ scheduleEntries: [null] })).not.toHaveLength(0));
});
