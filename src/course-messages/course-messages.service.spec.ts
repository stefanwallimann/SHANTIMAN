import { describe, it, expect, vi } from 'vitest';
import { IsNull } from 'typeorm';
import { CourseMessagesService } from './course-messages.service.js';
import { CourseMessage } from './entities/course-message.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { Lesson } from '../lessons/entities/lesson.entity.js';
import { CourseTrainer } from '../courses/entities/course-trainer.entity.js';
import { LessonTrainer } from '../lessons/entities/lesson-trainer.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';

function setup(roles: string[] = []) {
  const message = {
    id: 'm', tenantId: 't', courseId: 'c',
    lessonId: null, authorUserId: 'author',
    subject: 'Subject', body: 'Body', status: 'DRAFT',
  };

  const repos = new Map<any, any>([
    [CourseMessage, {
      findOne: vi.fn().mockResolvedValue(message),
      find: vi.fn().mockResolvedValue([message]),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
      remove: vi.fn().mockResolvedValue(undefined),
    }],
    [Course, {
      findOne: vi.fn().mockResolvedValue({
        id: 'c', tenantId: 't', responsibleTrainerId: 'author',
      }),
    }],
    [Lesson, {
      findOne: vi.fn().mockResolvedValue({ id: 'l' }),
    }],
    [CourseTrainer, {
      findOne: vi.fn().mockResolvedValue(null),
    }],
    [LessonTrainer, {
      findOne: vi.fn().mockResolvedValue(null),
    }],
    [CourseEnrollment, {
      findOne: vi.fn().mockResolvedValue(null),
    }],
  ]);

  const db = {
    getRepository: vi.fn((entity) => repos.get(entity)),
  };
  const resolver = {
    resolve: vi.fn().mockResolvedValue({ roles, permissions: [] }),
  };
  const service = new CourseMessagesService(db as any, resolver as any);
  return { service, repos, message };
}

describe('CourseMessages permissions and CRUD', () => {
  it('owner can update foreign message', async () => {
    const x = setup(['BUSINESS_OWNER']);
    await expect(x.service.update('t','c','m','owner',{subject:'New'}))
      .resolves.toMatchObject({ subject: 'New' });
  });

  it('author with STAFF_MEMBER can update', async () => {
    const x = setup(['STAFF_MEMBER']);
    await expect(x.service.update('t','c','m','author',{body:'New'}))
      .resolves.toMatchObject({ body: 'New' });
  });

  it('foreign trainer cannot update', async () => {
    const x = setup(['STAFF_MEMBER']);
    await expect(x.service.update('t','c','m','other',{body:'New'}))
      .rejects.toThrow('Message update not permitted');
  });

  it('foreign trainer cannot read draft', async () => {
    const x = setup(['STAFF_MEMBER']);
    await expect(x.service.get('t','c','m','other'))
      .rejects.toThrow('Message not found');
  });

  it('approved member can read published', async () => {
    const x = setup(['MEMBER']);
    x.message.status = 'PUBLISHED';
    x.repos.get(CourseEnrollment).findOne.mockResolvedValue({id:'e'});
    await expect(x.service.get('t','c','m','member'))
      .resolves.toMatchObject({id:'m'});
  });

  it('ended member cannot read published', async () => {
    const x = setup(['MEMBER']);
    x.message.status = 'PUBLISHED';
    await expect(x.service.get('t','c','m','member'))
      .rejects.toThrow('Message not found');
  });

  it('owner can create course draft', async () => {
    const x = setup(['BUSINESS_OWNER']);
    await expect(x.service.create('t','c',null,'owner',{
      subject:'Hello',body:'World',
    })).resolves.toMatchObject({status:'DRAFT',lessonId:null});
  });

  it('unassigned user cannot create', async () => {
    const x = setup([]);
    await expect(x.service.create('t','c',null,'other',{
      subject:'Hello',body:'World',
    })).rejects.toThrow('Message creation not permitted');
  });

  it('rejects blank content', async () => {
    const x = setup(['BUSINESS_OWNER']);
    await expect(x.service.create('t','c',null,'owner',{
      subject:'   ',body:'World',
    })).rejects.toThrow('Invalid message content');
  });

  it('rejects missing lesson scope', async () => {
    const x = setup(['BUSINESS_OWNER']);
    x.repos.get(Lesson).findOne.mockResolvedValue(null);
    await expect(x.service.create('t','c','missing','owner',{
      subject:'Hello',body:'World',
    })).rejects.toThrow('Lesson not found');
  });

  it('filters course messages by null lesson', async () => {
    const x = setup(['BUSINESS_OWNER']);
    await x.service.list('t','c',null,'owner');
    expect(x.repos.get(CourseMessage).find).toHaveBeenCalledWith({
      where: {tenantId:'t',courseId:'c',lessonId:IsNull()},
      order: {createdAt:'DESC'},
    });
  });

  it('owner can delete foreign message', async () => {
    const x = setup(['BUSINESS_OWNER']);
    await x.service.remove('t','c','m','owner');
    expect(x.repos.get(CourseMessage).remove).toHaveBeenCalled();
  });
});

describe('CourseMessages trainer assignments', () => {
  it('CourseTrainer can update own course message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.authorUserId = 'trainer';
    x.repos.get(CourseTrainer).findOne.mockResolvedValue({ userId: 'trainer' });

    await expect(
      x.service.update('t', 'c', 'm', 'trainer', { subject: 'Updated' }),
    ).resolves.toMatchObject({ subject: 'Updated' });
  });

  it('LessonTrainer can update own assigned lesson message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.lessonId = 'l';
    x.message.authorUserId = 'trainer';
    x.repos.get(LessonTrainer).findOne.mockResolvedValue({ userId: 'trainer' });

    await expect(
      x.service.update('t', 'c', 'm', 'trainer', { body: 'Updated' }),
    ).resolves.toMatchObject({ body: 'Updated' });
  });

  it('LessonTrainer cannot update another lesson message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.lessonId = 'other-lesson';
    x.message.authorUserId = 'trainer';

    await expect(
      x.service.update('t', 'c', 'm', 'trainer', { body: 'Updated' }),
    ).rejects.toThrow('Message update not permitted');
  });
});
