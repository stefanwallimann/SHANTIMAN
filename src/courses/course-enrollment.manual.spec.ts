import { describe, it, expect, vi } from 'vitest';
import { CourseEnrollmentService } from './course-enrollment.service.js';
import * as notifications from '../notifications/course-notifications.js';

vi.mock('../notifications/course-notifications.js');

function setup(options: {
  member?: boolean;
  approved?: number;
  capacity?: number;
  existing?: any;
  enrollment?: any;
  roles?: string[];
} = {}) {
  const course = {
    id: 'course',
    tenantId: 'tenant',
    defaultCapacity: options.capacity ?? 10,
    responsibleTrainerId: 'trainer',
  };

  const repo = {
    findOne: vi.fn().mockResolvedValue(options.existing ?? null),
    count: vi.fn().mockResolvedValue(options.approved ?? 0),
    create: vi.fn((value) => value),
    save: vi.fn(async (value) => value),
  };

  const query = {
    setLock: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn().mockResolvedValue(options.enrollment ?? null),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({ affected: 1, raw: [{ user_id: 'other' }] }),
  };

  const manager = {
    getRepository: vi.fn((entity) => {
      if (entity.name === 'Course') {
        return {
          createQueryBuilder: vi.fn(() => ({
            ...query,
            getOne: vi.fn().mockResolvedValue(course),
          })),
        };
      }
      if (entity.name === 'TenantUser') {
        return {
          findOne: vi.fn().mockResolvedValue(
            options.member === false ? null : {
              tenantId: 'tenant',
              userId: 'user',
            },
          ),
        };
      }
      return {
        ...repo,
        createQueryBuilder: vi.fn(() => query),
      };
    }),
  };

  const dataSource = {
    transaction: vi.fn(async (callback) => callback(manager)),
  };

  const resolver = {
    resolve: vi.fn().mockResolvedValue({
      roles: options.roles ?? ['BUSINESS_OWNER'],
      permissions: [],
    }),
  };

  const courses = {
    findOne: vi.fn().mockResolvedValue(course),
  };

  const service = new CourseEnrollmentService(
    repo as any,
    courses as any,
    resolver as any,
    dataSource as any,
  );

  return { service, repo, dataSource, manager, query };
}

describe('CourseEnrollment manual operations', () => {
  it('adds a participant directly as APPROVED', async () => {
    const { service } = setup();
    const result = await service.addParticipant(
      'tenant', 'course', 'user', 'owner',
    );
    expect(result.status).toBe('APPROVED');
    expect(result.decidedByUserId).toBe('owner');
    expect(notifications.notifyEnrollmentApproved).toHaveBeenCalledWith(
      expect.anything(), expect.objectContaining({ id: 'course' }), 'user', 'owner',
    );
  });

  it('rejects a user outside the studio', async () => {
    const { service } = setup({ member: false });
    await expect(
      service.addParticipant('tenant', 'course', 'user', 'owner'),
    ).rejects.toThrow('User is not a studio member');
  });

  it('rejects duplicate active enrollment', async () => {
    const { service } = setup({
      existing: { status: 'APPROVED' },
    });
    await expect(
      service.addParticipant('tenant', 'course', 'user', 'owner'),
    ).rejects.toThrow('Active enrollment already exists');
  });

  it('rejects manual admission at full capacity', async () => {
    const { service } = setup({ approved: 2, capacity: 2 });
    await expect(
      service.addParticipant('tenant', 'course', 'user', 'owner'),
    ).rejects.toThrow('Course capacity reached');
  });

  it('rejects pending requests when manual admission fills capacity', async () => {
    const { service, repo, query } = setup({ approved: 1, capacity: 2 });

    const result = await service.addParticipant(
      'tenant', 'course', 'user', 'owner',
    );

    expect(result.status).toBe('APPROVED');
    expect(repo.save).toHaveBeenCalledOnce();
    expect(query.update).toHaveBeenCalled();
    expect(query.execute).toHaveBeenCalledOnce();

    expect(repo.save).toHaveBeenCalledOnce();
  });

  it('allows explicit manual overbooking', async () => {
    const { service } = setup({ approved: 2, capacity: 2 });
    const result = await service.addParticipant(
      'tenant', 'course', 'user', 'owner', true,
    );
    expect(result.status).toBe('APPROVED');
  });

  it('rejects pending requests after explicit overbooking', async () => {
    const { service, query } = setup({
      approved: 2,
      capacity: 2,
    });

    const result = await service.addParticipant(
      'tenant', 'course', 'user', 'owner', true,
    );

    expect(result.status).toBe('APPROVED');
    expect(query.update).toHaveBeenCalled();
    expect(query.execute).toHaveBeenCalledOnce();
  });

  it('ends an APPROVED enrollment', async () => {
    const { service } = setup({
      enrollment: {
        id: 'enrollment',
        tenantId: 'tenant',
        courseId: 'course',
        userId: 'user',
        status: 'APPROVED',
      },
    });
    const result = await service.endEnrollment(
      'tenant', 'enrollment', 'owner',
    );
    expect(result.status).toBe('ENDED');
    expect(result.endedAt).toBeInstanceOf(Date);
    expect(result.endedByUserId).toBe('owner');
    expect(notifications.notifyEnrollmentEnded).toHaveBeenCalledWith(
      expect.anything(), expect.objectContaining({ id: 'course' }), 'user', 'owner',
    );
  });

  it('rejects ending a PENDING enrollment', async () => {
    const { service } = setup({
      enrollment: {
        id: 'enrollment',
        tenantId: 'tenant',
        courseId: 'course',
        status: 'PENDING',
      },
    });
    await expect(
      service.endEnrollment('tenant', 'enrollment', 'owner'),
    ).rejects.toThrow('Invalid enrollment status transition');
  });

  it('rejects unauthorized manual admission', async () => {
    const { service } = setup({ roles: ['MEMBER'] });
    await expect(
      service.addParticipant('tenant', 'course', 'user', 'member'),
    ).rejects.toThrow('Enrollment decision not permitted');
  });
});
