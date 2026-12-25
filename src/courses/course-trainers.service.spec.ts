import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseTrainersService } from './course-trainers.service.js';

describe('CourseTrainersService', () => {
  let roles: Record<string, string[]>;
  let course: any;
  let manager: any;
  let insert: any;
  let courses: any;
  let responsibility: any;
  let service: CourseTrainersService;

  beforeEach(() => {
    roles = {
      owner: ['BUSINESS_OWNER'], lead: ['STAFF_MEMBER'],
      trainer: ['STAFF_MEMBER'], member: ['MEMBER'],
    };
    course = { responsibleTrainerId: 'lead' };
    const query: any = { getOne: vi.fn(async () => course) };
    for (const m of ['setLock', 'where', 'andWhere']) query[m] = () => query;
    manager = {
      getRepository: () => ({ createQueryBuilder: () => query }),
      query: vi.fn().mockResolvedValue([[], 1]),
    };
    insert = { execute: vi.fn(), values: vi.fn(() => insert) };
    for (const m of ['insert', 'into', 'orIgnore']) insert[m] = () => insert;
    courses = { assertCanManageCourse: vi.fn() };
    responsibility = { transferCourseResponsibility: vi.fn() };
    service = new CourseTrainersService(
      {
        query: vi.fn().mockResolvedValue([]),
        createQueryBuilder: () => insert,
        transaction: (cb: any) => cb(manager),
      } as any,
      courses,
      { resolve: async (_t: string, u: string) => ({ roles: roles[u] ?? [], permissions: [] }) } as any,
      responsibility,
    );
  });

  it('assigns a STAFF_MEMBER', async () => {
    await service.add('t', 'c', 'owner', 'trainer');
    expect(insert.values).toHaveBeenCalledWith({
      tenantId: 't', courseId: 'c', userId: 'trainer', assignedByUserId: 'owner',
    });
  });

  it.each(['member', 'foreign'])('does not assign %s', async (user) => {
    await expect(service.add('t', 'c', 'owner', user))
      .rejects.toThrow('must be STAFF_MEMBER');
    expect(insert.execute).not.toHaveBeenCalled();
  });

  it('requires course management for listing and assigning', async () => {
    courses.assertCanManageCourse.mockRejectedValue(new Error('denied'));
    await expect(service.list('t', 'c', 'member')).rejects.toThrow('denied');
    await expect(service.add('t', 'c', 'member', 'trainer')).rejects.toThrow('denied');
    await expect(service.listCandidates('t', 'c', 'member')).rejects.toThrow('denied');
  });

  it.each(['owner', 'lead'])('%s removes a trainer', async (actor) => {
    await service.remove('t', 'c', actor, 'trainer');
    const [course, lessons] = manager.query.mock.calls;
    expect(course[0]).toContain('DELETE FROM course_trainers');
    expect(lessons[0]).toContain('DELETE FROM lesson_trainers');
    expect(lessons[0]).toContain("l.status <> 'COMPLETED' AND l.starts_at > now()");
    expect(course[1]).toEqual(['t', 'trainer', 'c']);
    expect(lessons[1]).toEqual(['t', 'trainer', 'c']);
  });

  it.each(['trainer', 'member'])('%s may not remove trainers', async (actor) => {
    await expect(service.remove('t', 'c', actor, 'trainer'))
      .rejects.toThrow('not permitted');
    expect(manager.query).not.toHaveBeenCalled();
  });

  it('rejects removing someone who is not a trainer', async () => {
    manager.query.mockResolvedValue([[], 0]);
    await expect(service.remove('t', 'c', 'owner', 'trainer'))
      .rejects.toThrow('Course trainer not found');
  });

  it('keeps the responsible trainer', async () => {
    await expect(service.remove('t', 'c', 'owner', 'lead'))
      .rejects.toThrow('Transfer course responsibility first');
  });

  it('delegates responsibility transfer', async () => {
    await service.transferResponsibility('t', 'c', 'owner', 'trainer');
    expect(responsibility.transferCourseResponsibility)
      .toHaveBeenCalledWith('t', 'c', 'owner', 'trainer');
  });
});
