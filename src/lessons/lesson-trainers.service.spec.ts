import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonTrainersService } from './lesson-trainers.service.js';

describe('LessonTrainersService', () => {
  let query: ReturnType<typeof vi.fn>;
  let courses: { assertCanManageCourse: ReturnType<typeof vi.fn> };
  let service: LessonTrainersService;
  let lessons: Array<{ status: string }>;
  let trainers: unknown[];

  beforeEach(() => {
    lessons = [{ status: 'DRAFT' }, { status: 'SCHEDULED' }];
    trainers = [{}];
    query = vi.fn(async (sql: string) => {
      if (sql.includes('FROM lessons')) return lessons;
      return sql.includes('FOR SHARE') ? trainers : [];
    });
    courses = { assertCanManageCourse: vi.fn() };
    service = new LessonTrainersService(
      { query, transaction: (cb: any) => cb({ query }) } as any, courses as any,
    );
  });

  const replace = () =>
    service.replace('t', 'c', 'actor', ['l1', 'l2'], ['trainer']);
  const writes = () => query.mock.calls.filter(
    ([sql]) => /^\s*(DELETE|INSERT)/.test(String(sql)),
  );

  it('replaces the trainers of all lessons', async () => {
    await replace();
    expect(writes().map(([, params]) => params)).toEqual([
      ['t', 'c', ['l1', 'l2']],
      ['t', 'c', ['l1', 'l2'], ['trainer'], 'actor'],
    ]);
  });

  it.each([
    ['missing lesson', () => { lessons.pop(); }, 'Lesson not found'],
    ['completed lesson', () => { lessons[0].status = 'COMPLETED'; }, 'Completed lesson'],
    ['user who is no course trainer', () => { trainers = []; }, 'must be a course trainer'],
    ['actor without rights', () => {
      courses.assertCanManageCourse.mockRejectedValue(new Error('denied'));
    }, 'denied'],
  ])('rejects a %s', async (_name, prepare, message) => {
    prepare();
    await expect(replace()).rejects.toThrow(message);
    expect(writes()).toEqual([]);
  });

  it('lists only for those who manage the course', async () => {
    courses.assertCanManageCourse.mockRejectedValue(new Error('denied'));
    await expect(service.list('t', 'c', 'member')).rejects.toThrow('denied');
    expect(query).not.toHaveBeenCalled();
  });
});
