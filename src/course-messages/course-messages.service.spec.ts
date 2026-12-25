import { describe, it, expect, vi } from 'vitest';
import { IsNull } from 'typeorm';
import { CourseMessagesService } from './course-messages.service.js';
import { CourseMessage } from './entities/course-message.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { Lesson } from '../lessons/entities/lesson.entity.js';
import { CourseTrainer } from '../courses/entities/course-trainer.entity.js';
import { User } from '../users/entities/user.entity.js';
import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import * as notifications from '../notifications/course-notifications.js';

vi.mock('../notifications/course-notifications.js');

function setup(roles: string[] = [], permissions: string[] = []) {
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
      findOneOrFail: vi.fn().mockResolvedValue({ id: 'c', tenantId: 't' }),
    }],
    [Lesson, {
      findOne: vi.fn().mockResolvedValue({ id: 'l' }),
      find: vi.fn().mockResolvedValue([]),
    }],
    [CourseTrainer, {
      findOne: vi.fn().mockResolvedValue(null),
    }],
    [CourseEnrollment, {
      findOne: vi.fn().mockResolvedValue(null),
    }],
    [User, {
      find: vi.fn().mockResolvedValue([
        { id: 'author', firstName: 'Anna', lastName: 'Muster' },
      ]),
    }],
  ]);

  const db = {
    getRepository: vi.fn((entity) => repos.get(entity)),
    transaction: vi.fn(async (callback): Promise<unknown> => callback(db)),
  };
  const resolver = {
    resolve: vi.fn().mockResolvedValue({ roles, permissions }),
  };
  const service = new CourseMessagesService(db as any, resolver as any);
  return { service, repos, message };
}

describe('CourseMessages overview and visibility', () => {
  const approve = (x: ReturnType<typeof setup>) =>
    x.repos.get(CourseEnrollment).findOne.mockResolvedValue({ status: 'APPROVED' });

  it('names the author and marks manageable messages', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.repos.get(CourseMessage).find.mockResolvedValue([
      x.message, { ...x.message, id: 'draft', authorUserId: 'other' },
      { ...x.message, id: 'pub', authorUserId: 'other', status: 'PUBLISHED' },
    ]);
    expect(await x.service.listAll('t', 'c', 'author')).toEqual([
      expect.objectContaining({ id: 'm', authorName: 'Anna Muster', canManage: true }),
      expect.objectContaining({ id: 'pub', authorName: null, canManage: false }),
    ]);
  });

  it('hides messages of draft lessons from participants', async () => {
    const x = setup(['MEMBER']);
    approve(x);
    x.repos.get(CourseMessage).find.mockResolvedValue([
      { ...x.message, id: 'a', status: 'PUBLISHED', lessonId: 'draft' },
      { ...x.message, id: 'b', status: 'PUBLISHED', lessonId: 'l' },
      { ...x.message, id: 'c' },
    ]);
    x.repos.get(Lesson).find.mockResolvedValue([{ id: 'draft' }]);
    const result = await x.service.listAll('t', 'c', 'member');
    expect(result.map(({ id }) => id)).toEqual(['b']);
    expect(result[0].canManage).toBe(false);
  });

  it('hides messages of a draft course from participants', async () => {
    const x = setup(['MEMBER']);
    approve(x);
    x.message.status = 'PUBLISHED';
    x.repos.get(Course).findOne.mockResolvedValue({ id: 'c', status: 'DRAFT' });
    expect(await x.service.listAll('t', 'c', 'member')).toEqual([]);
    await expect(x.service.get('t', 'c', 'm', 'member')).rejects.toThrow('not found');
  });

  it('shows nothing without an approved enrollment', async () => {
    const x = setup(['MEMBER']);
    x.message.status = 'PUBLISHED';
    expect(await x.service.listAll('t', 'c', 'member')).toEqual([]);
  });

  it.each([
    [['STAFF_MEMBER'], true],
    [['MEMBER'], false],
  ])('courses.manage_studio lets %s write: %s', async (roles, allowed) => {
    const x = setup(roles, ['courses.manage_studio']);
    const result = x.service.create('t', 'c', null, 'other', {
      subject: 'Hallo', body: 'Text',
    });
    await (allowed
      ? expect(result).resolves.toMatchObject({ status: 'DRAFT' })
      : expect(result).rejects.toThrow('not permitted'));
  });
});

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

  it('CourseTrainer can update own lesson message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.lessonId = 'l';
    x.message.authorUserId = 'trainer';
    x.repos.get(CourseTrainer).findOne.mockResolvedValue({ userId: 'trainer' });

    await expect(
      x.service.update('t', 'c', 'm', 'trainer', { body: 'Updated' }),
    ).resolves.toMatchObject({ body: 'Updated' });
  });

  it('STAFF_MEMBER without course assignment cannot update a lesson message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.lessonId = 'other-lesson';
    x.message.authorUserId = 'trainer';

    await expect(
      x.service.update('t', 'c', 'm', 'trainer', { body: 'Updated' }),
    ).rejects.toThrow('Message update not permitted');
  });
});

describe('CourseMessages publication', () => {
  function publicationSetup(
    status: 'DRAFT' | 'PUBLISHED',
    roles = ['BUSINESS_OWNER'],
  ) {
    const x = setup(roles);
    x.message.status = status;
    const qb: any = {
      update: vi.fn().mockReturnThis(),
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue({ affected: 1 }),
    };
    x.repos.get(CourseMessage).createQueryBuilder =
      vi.fn().mockReturnValue(qb);
    return { ...x, qb };
  }

  it('publishes draft with timestamp', async () => {
    const x = publicationSetup('DRAFT');
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(x.qb.set).toHaveBeenCalledWith({
      status: 'PUBLISHED',
      publishedAt: expect.any(Date),
    });
  });

  it('notifies once per publication', async () => {
    vi.clearAllMocks();
    const x = publicationSetup('DRAFT');
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(notifications.notifyMessagePublished).toHaveBeenCalledWith(
      expect.anything(), { id: 'c', tenantId: 't' },
      expect.objectContaining({ subject: 'Subject', lessonId: null }), 'owner',
    );

    await x.service.withdrawPublication('t', 'c', 'm', 'owner');
    x.qb.execute.mockResolvedValue({ affected: 0 });
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(notifications.notifyMessagePublished).toHaveBeenCalledOnce();
  });

  it('uses conditional update for repeated publish', async () => {
    const x = publicationSetup('PUBLISHED');
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(x.qb.andWhere).toHaveBeenCalledWith(
      'status <> :target', { target: 'PUBLISHED' },
    );
  });

  it('withdraws publication and clears timestamp', async () => {
    const x = publicationSetup('PUBLISHED');
    await x.service.withdrawPublication('t', 'c', 'm', 'owner');
    expect(x.qb.set).toHaveBeenCalledWith({
      status: 'DRAFT',
      publishedAt: null,
    });
  });

  it('uses conditional update for repeated withdrawal', async () => {
    const x = publicationSetup('DRAFT');
    await x.service.withdrawPublication('t', 'c', 'm', 'owner');
    expect(x.qb.andWhere).toHaveBeenCalledWith(
      'status <> :target', { target: 'DRAFT' },
    );
  });

  it('sets new timestamp on republication', async () => {
    const x = publicationSetup('DRAFT');
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(x.qb.set).toHaveBeenCalledWith({
      status: 'PUBLISHED',
      publishedAt: expect.any(Date),
    });
  });

  it('rejects unauthorized publication', async () => {
    const x = publicationSetup('DRAFT', []);
    await expect(x.service.publish('t', 'c', 'm', 'other'))
      .rejects.toThrow('Message publication not permitted');
    expect(x.qb.execute).not.toHaveBeenCalled();
  });

  it('uses tenant, course and status conditions', async () => {
    const x = publicationSetup('DRAFT');
    await x.service.publish('t', 'c', 'm', 'owner');
    expect(x.qb.where).toHaveBeenCalledWith(
      'id = :messageId', { messageId: 'm' },
    );
    expect(x.qb.andWhere).toHaveBeenCalledWith(
      'tenant_id = :tenantId', { tenantId: 't' },
    );
    expect(x.qb.andWhere).toHaveBeenCalledWith(
      'course_id = :courseId', { courseId: 'c' },
    );
    expect(x.qb.andWhere).toHaveBeenCalledWith(
      'status <> :target', { target: 'PUBLISHED' },
    );
  });
});

describe('CourseMessages REST scope isolation', () => {
  it.each([
    ['course message through lesson scope', null, 'l'],
    ['lesson message through course scope', 'l', null],
    ['message from another lesson', 'l', 'other'],
  ])('rejects %s', async (_name, actual, requested) => {
    const x = setup(['BUSINESS_OWNER']);
    x.message.lessonId = actual;
    await expect(x.service.get('t','c','m','owner',requested))
      .rejects.toThrow('Message not found');
  });

  it('rejects update through wrong lesson', async () => {
    const x = setup(['BUSINESS_OWNER']);
    x.message.lessonId = 'l';
    await expect(x.service.update('t','c','m','owner',
      {subject:'Changed'},'other'))
      .rejects.toThrow('Message not found');
  });

  it('rejects delete through wrong lesson', async () => {
    const x = setup(['BUSINESS_OWNER']);
    x.message.lessonId = 'l';
    await expect(x.service.remove('t','c','m','owner','other'))
      .rejects.toThrow('Message not found');
    expect(x.repos.get(CourseMessage).remove).not.toHaveBeenCalled();
  });

  it('rejects publish through wrong lesson', async () => {
    const x = setup(['BUSINESS_OWNER']);
    x.message.lessonId = 'l';
    await expect(x.service.publish('t','c','m','owner','other'))
      .rejects.toThrow('Message not found');
  });

  it('rejects withdrawal through wrong lesson', async () => {
    const x = setup(['BUSINESS_OWNER']);
    x.message.lessonId = 'l';
    await expect(x.service.withdrawPublication('t','c','m','owner','other'))
      .rejects.toThrow('Message not found');
  });
});

describe('CourseMessages dynamic visibility I3-B', () => {
  it('CourseTrainer reads foreign published message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.status = 'PUBLISHED';
    x.repos.get(CourseTrainer).findOne.mockResolvedValue({ userId: 'trainer' });

    await expect(x.service.get('t','c','m','trainer'))
      .resolves.toMatchObject({ id: 'm' });
  });

  it('CourseTrainer reads published lesson message', async () => {
    const x = setup(['STAFF_MEMBER']);
    x.message.status = 'PUBLISHED';
    x.message.lessonId = 'l';
    x.repos.get(CourseTrainer).findOne.mockResolvedValue({ userId: 'trainer' });

    await expect(x.service.get('t','c','m','trainer','l'))
      .resolves.toMatchObject({ id: 'm', lessonId: 'l' });
  });

  it('newly APPROVED member reads older published message', async () => {
    const x = setup(['MEMBER']);
    x.message.status = 'PUBLISHED';

    const enrollment = x.repos.get(CourseEnrollment);
    enrollment.findOne.mockResolvedValueOnce(null);
    await expect(x.service.get('t','c','m','member'))
      .rejects.toThrow('Message not found');

    enrollment.findOne.mockResolvedValueOnce({
      userId: 'member', status: 'APPROVED',
    });
    await expect(x.service.get('t','c','m','member'))
      .resolves.toMatchObject({ id: 'm' });
  });

  it('ENDED member loses published message access immediately', async () => {
    const x = setup(['MEMBER']);
    x.message.status = 'PUBLISHED';

    const enrollment = x.repos.get(CourseEnrollment);
    enrollment.findOne.mockResolvedValueOnce({
      userId: 'member', status: 'APPROVED',
    });
    await expect(x.service.get('t','c','m','member'))
      .resolves.toMatchObject({ id: 'm' });

    enrollment.findOne.mockResolvedValueOnce(null);
    await expect(x.service.get('t','c','m','member'))
      .rejects.toThrow('Message not found');
  });
});
