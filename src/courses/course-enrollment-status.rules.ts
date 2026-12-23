import { BadRequestException } from '@nestjs/common';

export type EnrollmentStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'ENDED';

const transitions: Record<EnrollmentStatus, EnrollmentStatus[]> = {
  PENDING: ['APPROVED', 'REJECTED', 'WITHDRAWN'],
  APPROVED: ['ENDED'],
  REJECTED: [],
  WITHDRAWN: [],
  ENDED: [],
};

export function assertEnrollmentStatusTransition(
  current: EnrollmentStatus,
  next: EnrollmentStatus,
): void {
  if (!transitions[current]?.includes(next)) {
    throw new BadRequestException(
      `Invalid enrollment status transition: ${current} -> ${next}`,
    );
  }
}
