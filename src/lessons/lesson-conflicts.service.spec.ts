import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonConflictsService } from './lesson-conflicts.service.js';

describe('LessonConflictsService', () => {
  const start = '2027-01-10T18:00:00Z';
  let planned: any[];
  let existing: any[];
  let query: ReturnType<typeof vi.fn>;
  let courses: { assertCanManageCourse: ReturnType<typeof vi.fn> };
  let service: LessonConflictsService;

  const lesson = (values = {}) => ({
    id: 'x', courseId: 'other', courseTitle: 'Pilates',
    startsAt: new Date(start), durationMinutes: 60, location: 'Saal 1',
    trainers: [{ userId: 'a', name: 'Anna Muster' }], ...values,
  });

  beforeEach(() => {
    planned = [];
    existing = [lesson()];
    query = vi.fn(async (sql: string) => {
      if (sql.includes('timezone')) return [{ timezone: 'Europe/Zurich' }];
      if (sql.includes('FROM course_trainers')) return [{ userId: 'a', name: '' }];
      return sql.includes("l.status <> 'CANCELLED'") ? existing : planned;
    });
    courses = {
      assertCanManageCourse: vi.fn().mockResolvedValue({
        defaultDurationMinutes: 60, defaultLocation: 'Saal 2',
        responsibleTrainerId: 'a',
      }),
    };
    service = new LessonConflictsService({ query } as any, courses as any);
  });

  const find = (dto: any) => service.find('t', 'c', 'actor', dto);

  it('uses course defaults and the default trainer for new lessons', async () => {
    expect(await find({ startsAt: start })).toMatchObject([
      { courseTitle: 'Pilates', location: null, trainers: ['Anna Muster'] },
    ]);
  });

  it('checks later dates of a series', async () => {
    existing = [lesson({ startsAt: new Date('2027-01-24T18:30:00Z') })];
    expect(await find({ startsAt: start, count: 2 })).toEqual([]);
    expect(await find({ startsAt: start, count: 3 })).toHaveLength(1);
  });

  it('applies changes to existing lessons and excludes them', async () => {
    planned = [lesson({ id: 'l1', location: 'Park', trainers: [] })];
    expect(await find({ lessonIds: ['l1'] })).toEqual([]);
    expect(await find({ lessonIds: ['l1'], trainerIds: ['a'] }))
      .toMatchObject([{ location: null, trainers: ['Anna Muster'] }]);
    expect(await find({ lessonIds: ['l1'], locationOverride: 'saal 1' }))
      .toMatchObject([{ location: 'Saal 1', trainers: [] }]);
    // null falls back to the course default, here "Saal 2".
    expect(await find({ lessonIds: ['l1'], locationOverride: null })).toEqual([]);
    expect(query.mock.lastCall?.[1][1]).toEqual(['l1']);
  });

  it('rejects incomplete or ambiguous input', async () => {
    await expect(find({})).rejects.toThrow('startsAt required');
    await expect(find({ lessonIds: ['l1', 'l2'], startsAt: start }))
      .rejects.toThrow('one lesson only');
    await expect(find({ lessonIds: ['foreign'] })).rejects.toThrow('not found');
  });

  it('requires course management', async () => {
    courses.assertCanManageCourse.mockRejectedValue(new Error('denied'));
    await expect(find({ startsAt: start })).rejects.toThrow('denied');
    expect(query).not.toHaveBeenCalled();
  });
});
