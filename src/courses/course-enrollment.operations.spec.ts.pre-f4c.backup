import { describe, it, expect, vi } from 'vitest';
import { CourseEnrollmentService } from './course-enrollment.service.js';

function setup(options: {
  status?: string;
  capacity?: number;
  approved?: number;
  existing?: any;
  enrollment?: any;
} = {}) {
  const course = {
    id: 'course',
    tenantId: 'tenant',
    status: options.status ?? 'PUBLISHED',
    defaultCapacity: options.capacity ?? 10,
  };

  const repo = {
    count: vi.fn().mockResolvedValue(options.approved ?? 0),
    findOne: vi.fn().mockResolvedValue(options.existing ?? null),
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
      roles: ['MEMBER'],
      permissions: [],
    }),
  };

  const service = new CourseEnrollmentService(
    repo as any,
    {} as any,
    resolver as any,
    dataSource as any,
  );

  return { service, repo, manager, dataSource };
}

describe('CourseEnrollment operations', () => {
  it('creates a PENDING enrollment', async () => {
    const { service, repo, dataSource } = setup();

    const result = await service.requestEnrollment(
      'tenant', 'course', 'user',
    );

    expect(result.status).toBe('PENDING');
    expect(result.userId).toBe('user');
    expect(repo.save).toHaveBeenCalledOnce();
    expect(dataSource.transaction).toHaveBeenCalledOnce();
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
