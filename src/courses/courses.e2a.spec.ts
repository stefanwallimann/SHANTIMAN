import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { CoursesService } from './courses.service.js';

const id = 'course-1';
const tenantId = 'tenant-a';
const course = { id, tenantId, courseType: 'RECURRING', title: 'Yoga' };
const entries = [
  { id: 'entry-2', executionDate: '2028-03-01', startTime: '19:00', durationMinutes: 60 },
  { id: 'entry-1', executionDate: '2028-02-29', startTime: '18:15', durationMinutes: 75 },
];
function fixture(record: typeof course | null = course) {
  const courseRepo = { findOne: vi.fn(async () => record) };
  const scheduleRepo = { find: vi.fn(async () => entries) };
  const db = { transaction: vi.fn(), getRepository: vi.fn(() => scheduleRepo) };
  const service = new CoursesService(courseRepo as never, db as never);
  return { service, courseRepo, scheduleRepo, db };
}

describe('F6-C3-E2-A read-only course schedules', () => {
  it('returns null for missing course without querying entries', async () => {
    const x = fixture(null);
    expect(await x.service.findOne(id, tenantId)).toBeNull();
  });
  it('returns ordered schedule data from tenant-scoped query', async () => {
    const x = fixture();
    const result = await x.service.findOne(id, tenantId);
    expect(result?.scheduleEntries).toHaveLength(2);
    expect(x.scheduleRepo.find).toHaveBeenCalledWith({
      where: { tenantId, courseId: id },
      order: { executionDate: 'ASC', startTime: 'ASC', id: 'ASC' },
    });
  });
  it('retains existing course fields', async () => {
    const x = fixture();
    const result = await x.service.findOne(id, tenantId);
    expect(result?.title).toBe('Yoga');
  });
});
