import { describe, it, expect, vi } from 'vitest';
import { CourseEnrollmentService } from './course-enrollment.service.js';

function setup(roles: string[], responsibleTrainerId = 'trainer') {
  const resolver = {
    resolve: vi.fn().mockResolvedValue({ roles, permissions: [] }),
  };
  const courses = {
    findOne: vi.fn().mockResolvedValue({ responsibleTrainerId }),
  };
  const service = new CourseEnrollmentService(
    {} as any, courses as any, resolver as any, {} as any,
  );
  return service;
}

describe('CourseEnrollment permissions', () => {
  it('allows MEMBER request', async () => {
    await expect(setup(['MEMBER']).assertCanRequest('t', 'u'))
      .resolves.toBeUndefined();
  });

  it('rejects non-MEMBER request', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanRequest('t', 'u'))
      .rejects.toThrow('MEMBER access required');
  });

  it('allows BUSINESS_OWNER decision', async () => {
    await expect(setup(['BUSINESS_OWNER']).assertCanDecide('t', 'c', 'owner'))
      .resolves.toBeUndefined();
  });

  it('allows responsible STAFF_MEMBER decision', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanDecide('t', 'c', 'trainer'))
      .resolves.toBeUndefined();
  });

  it('rejects unrelated STAFF_MEMBER decision', async () => {
    await expect(setup(['STAFF_MEMBER']).assertCanDecide('t', 'c', 'other'))
      .rejects.toThrow('Enrollment decision not permitted');
  });
});
