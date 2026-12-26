import { describe, it, expect, vi } from 'vitest';
import { CourseEnrollmentService } from './course-enrollment.service.js';
import * as notifications from '../notifications/course-notifications.js';

import { admitToStudio } from './studio-membership.js';

vi.mock('../notifications/course-notifications.js');
vi.mock('./studio-membership.js');

function setup(options: {
  status?: string;
  capacity?: number;
  approved?: number;
  existing?: any;
  enrollment?: any;
  roles?: string[];
} = {}) {
  const course = {
    id: 'course',
    tenantId: 'tenant',
    status: options.status ?? 'PUBLISHED',
    defaultCapacity: options.capacity ?? 10,
  };

  const repo = {
    count: vi.fn().mockResolvedValue(options.approved ?? 0),
    findOne: vi.fn().mockResolvedValue(options.existing ?? options.enrollment ?? null),
    create: vi.fn((value) => value),
    save: vi.fn(async (value) => value),
  };

  const query = {
    setLock: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    getOne: vi.fn().mockResolvedValue(course),
  };

  const enrollmentQuery = {
    ...query,
    getOne: vi.fn().mockResolvedValue(options.enrollment ?? null),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({ affected: 1, raw: [{ user_id: 'other' }] }),
  };

  const manager = {
    getRepository: vi.fn((entity) => {
      if (entity.name === 'Course') {
        return { createQueryBuilder: vi.fn(() => query) };
      }
      return {
        ...repo,
        createQueryBuilder: vi.fn(() => enrollmentQuery),
      };
    }),
  };

  const dataSource = {
    transaction: vi.fn(async (callback) => callback(manager)),
  };

  const resolver = {
    resolve: vi.fn().mockResolvedValue({
      roles: options.roles ?? ['MEMBER'],
      permissions: [],
    }),
  };

  const service = new CourseEnrollmentService(
    repo as any,
    { findOne: vi.fn().mockResolvedValue({ responsibleTrainerId: 'trainer' }) } as any,
    resolver as any,
    dataSource as any,
  );

  return { service, repo, manager, dataSource };
}

describe('CourseEnrollment operations', () => {
  it('creates a PENDING enrollment', async () => {
    const { service, repo, manager, dataSource } = setup();

    const result = await service.requestEnrollment(
      'tenant', 'course', 'user',
    );

    expect(result.status).toBe('PENDING');
    expect(result.userId).toBe('user');
    expect(repo.save).toHaveBeenCalledOnce();
    expect(dataSource.transaction).toHaveBeenCalledOnce();
    expect(notifications.notifyEnrollmentRequested).toHaveBeenCalledWith(
      manager, expect.objectContaining({ id: 'course' }), 'user',
    );
  });

  it('accepts requests of users outside the studio', async () => {
    const { service } = setup({ roles: [] });
    await expect(service.requestEnrollment('tenant', 'course', 'user'))
      .resolves.toMatchObject({ status: 'PENDING' });
    expect(admitToStudio).not.toHaveBeenCalled();
  });

  it('rejects enrollment for unpublished courses', async () => {
    const { service } = setup({ status: 'DRAFT' });

    await expect(
      service.requestEnrollment('tenant', 'course', 'user'),
    ).rejects.toThrow('Course is not open for enrollment');
  });

  it('rejects enrollment when capacity is reached', async () => {
    const { service } = setup({ capacity: 2, approved: 2 });

    await expect(
      service.requestEnrollment('tenant', 'course', 'user'),
    ).rejects.toThrow('Course capacity reached');
  });

  it('rejects duplicate active enrollment', async () => {
    const { service } = setup({
      existing: { id: 'existing', status: 'PENDING' },
    });

    await expect(
      service.requestEnrollment('tenant', 'course', 'user'),
    ).rejects.toThrow('Active enrollment already exists');
  });

  it('withdraws an own PENDING enrollment', async () => {
    const { service, repo } = setup({
      enrollment: {
        id: 'enrollment',
        tenantId: 'tenant',
        userId: 'user',
        status: 'PENDING',
      },
    });

    const result = await service.withdrawEnrollment(
      'tenant', 'enrollment', 'user',
    );

    expect(result.status).toBe('WITHDRAWN');
    expect(repo.save).toHaveBeenCalledOnce();
  });

  it('rejects withdrawal of APPROVED enrollment', async () => {
    const { service } = setup({
      enrollment: {
        id: 'enrollment',
        tenantId: 'tenant',
        userId: 'user',
        status: 'APPROVED',
      },
    });

    await expect(
      service.withdrawEnrollment('tenant', 'enrollment', 'user'),
    ).rejects.toThrow('Invalid enrollment status transition');
  });

  it('rejects withdrawal of an unavailable enrollment', async () => {
    const { service } = setup();

    await expect(
      service.withdrawEnrollment('tenant', 'enrollment', 'user'),
    ).rejects.toThrow('Enrollment not found');
  });
});

describe('CourseEnrollment decisions', () => {
  const pending = () => ({
    id: 'enrollment',
    tenantId: 'tenant',
    courseId: 'course',
    userId: 'user',
    status: 'PENDING',
  });

  it('approves a pending enrollment', async () => {
    const { service, repo, manager } = setup({
      roles: ['BUSINESS_OWNER'],
      enrollment: pending(),
    });

    const result = await service.approveEnrollment(
      'tenant', 'enrollment', 'owner',
    );

    expect(result.status).toBe('APPROVED');
    expect(result.decidedByUserId).toBe('owner');
    expect(result.decidedAt).toBeInstanceOf(Date);
    expect(repo.save).toHaveBeenCalledOnce();
    expect(notifications.notifyEnrollmentApproved).toHaveBeenCalledWith(
      manager, expect.objectContaining({ id: 'course' }), 'user', 'owner',
    );
    expect(admitToStudio).toHaveBeenCalledWith(manager, 'tenant', 'user');
  });

  it('rejects a pending enrollment with reason', async () => {
    const { service } = setup({
      roles: ['BUSINESS_OWNER'],
      enrollment: pending(),
    });

    const result = await service.rejectEnrollment(
      'tenant', 'enrollment', 'owner', '  No capacity  ',
    );

    expect(result.status).toBe('REJECTED');
    expect(result.decisionReason).toBe('No capacity');
    expect(result.decidedByUserId).toBe('owner');
    expect(notifications.notifyEnrollmentRejected).toHaveBeenCalledWith(
      expect.anything(), expect.anything(), 'user', 'owner', 'No capacity',
    );
  });

  it('rejects remaining PENDING requests when capacity is reached', async () => {
    const { service, manager } = setup({
      roles: ['BUSINESS_OWNER'],
      enrollment: pending(),
      capacity: 2,
      approved: 1,
    });

    const result = await service.approveEnrollment(
      'tenant', 'enrollment', 'owner',
    );

    expect(result.status).toBe('APPROVED');
    const enrollmentRepo = manager.getRepository(
      { name: 'CourseEnrollment' },
    );
    const updateQuery = enrollmentRepo.createQueryBuilder();
    expect(updateQuery.update).toHaveBeenCalled();
    expect(updateQuery.execute).toHaveBeenCalledOnce();
    expect(notifications.notifyCapacityReached).toHaveBeenCalledWith(
      manager, expect.objectContaining({ id: 'course' }), ['other'], 'owner',
    );
  });

  it('prevents approval while the course is a draft', async () => {
    const { service, repo } = setup({
      enrollment: { id: 'e', courseId: 'c', status: 'PENDING' },
      status: 'DRAFT', roles: ['BUSINESS_OWNER'],
    });
    await expect(service.approveEnrollment('t', 'e', 'owner'))
      .rejects.toThrow('Course is not open for enrollment');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('prevents approval at full capacity', async () => {
    const { service } = setup({
      roles: ['BUSINESS_OWNER'],
      enrollment: pending(),
      capacity: 2,
      approved: 2,
    });

    await expect(
      service.approveEnrollment('tenant', 'enrollment', 'owner'),
    ).rejects.toThrow('Course capacity reached');
  });

  it('prevents approval of an already decided enrollment', async () => {
    const { service } = setup({
      roles: ['BUSINESS_OWNER'],
      enrollment: { ...pending(), status: 'REJECTED' },
    });

    await expect(
      service.approveEnrollment('tenant', 'enrollment', 'owner'),
    ).rejects.toThrow('Invalid enrollment status transition');
  });

  it('rejects unauthorized decision makers', async () => {
    const { service } = setup({
      roles: ['STAFF_MEMBER'],
      enrollment: pending(),
    });

    await expect(
      service.rejectEnrollment('tenant', 'enrollment', 'other'),
    ).rejects.toThrow('Enrollment decision not permitted');
  });
});
