import { describe, it, expect, vi } from 'vitest';
import { CourseEnrollmentsController } from './course-enrollments.controller.js';

function setup() {
  const service = {
    listCourseParticipants: vi.fn().mockResolvedValue([]),
    requestEnrollment: vi.fn().mockResolvedValue({ status: 'PENDING' }),
    withdrawEnrollment: vi.fn().mockResolvedValue({ status: 'WITHDRAWN' }),
    approveEnrollment: vi.fn().mockResolvedValue({ status: 'APPROVED' }),
    rejectEnrollment: vi.fn().mockResolvedValue({ status: 'REJECTED' }),
    addParticipant: vi.fn().mockResolvedValue({ status: 'APPROVED' }),
    endEnrollment: vi.fn().mockResolvedValue({ status: 'ENDED' }),
    assertEnrollmentBelongsToCourse: vi.fn().mockResolvedValue(undefined),
  };

  const controller = new CourseEnrollmentsController(service as any);
  return { controller, service };
}

describe('CourseEnrollmentsController', () => {
  it('requests enrollment for the authenticated user', async () => {
    const { controller, service } = setup();
    await controller.request('tenant', 'course', 'user');
    expect(service.requestEnrollment).toHaveBeenCalledWith(
      'tenant', 'course', 'user',
    );
  });

  it('checks course ownership before withdrawal', async () => {
    const { controller, service } = setup();
    await controller.withdraw('tenant', 'course', 'enrollment', 'user');
    expect(service.assertEnrollmentBelongsToCourse).toHaveBeenCalledWith(
      'tenant', 'course', 'enrollment',
    );
    expect(service.withdrawEnrollment).toHaveBeenCalledWith(
      'tenant', 'enrollment', 'user',
    );
  });

  it('checks course ownership before approval', async () => {
    const { controller, service } = setup();
    await controller.approve('tenant', 'course', 'enrollment', 'owner');
    expect(service.assertEnrollmentBelongsToCourse).toHaveBeenCalledWith(
      'tenant', 'course', 'enrollment',
    );
    expect(service.approveEnrollment).toHaveBeenCalledWith(
      'tenant', 'enrollment', 'owner',
    );
  });

  it('passes rejection reason', async () => {
    const { controller, service } = setup();
    await controller.reject(
      'tenant', 'course', 'enrollment', 'owner', { reason: 'Full' },
    );
    expect(service.rejectEnrollment).toHaveBeenCalledWith(
      'tenant', 'enrollment', 'owner', 'Full',
    );
  });

  it('passes manual overbooking flag', async () => {
    const { controller, service } = setup();
    await controller.addParticipant(
      'tenant', 'course', 'owner',
      { userId: 'user', allowOverbook: true },
    );
    expect(service.addParticipant).toHaveBeenCalledWith(
      'tenant', 'course', 'user', 'owner', true,
    );
  });

  it('checks course ownership before ending', async () => {
    const { controller, service } = setup();
    await controller.end('tenant', 'course', 'enrollment', 'owner');
    expect(service.assertEnrollmentBelongsToCourse).toHaveBeenCalledWith(
      'tenant', 'course', 'enrollment',
    );
    expect(service.endEnrollment).toHaveBeenCalledWith(
      'tenant', 'enrollment', 'owner',
    );
  });

  it('does not mutate enrollment if course check fails', async () => {
    const { controller, service } = setup();
    service.assertEnrollmentBelongsToCourse.mockRejectedValue(
      new Error('Enrollment not found'),
    );

    await expect(
      controller.approve('tenant', 'course', 'enrollment', 'owner'),
    ).rejects.toThrow('Enrollment not found');

    expect(service.approveEnrollment).not.toHaveBeenCalled();
  });
  it("delegates participant listing with tenant course and actor", async () => {
    const { controller, service } = setup();
    await controller.listParticipants("tenant", "course", "owner");
    expect(service.listCourseParticipants).toHaveBeenCalledWith(
      "tenant", "course", "owner",
    );
  });

});
