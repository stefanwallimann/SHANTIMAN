import { BadRequestException } from '@nestjs/common';

export type LessonStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

const transitions: Record<LessonStatus, LessonStatus[]> = {
  DRAFT: ['SCHEDULED'],
  SCHEDULED: ['CANCELLED', 'COMPLETED'],
  COMPLETED: ['SCHEDULED'],
  CANCELLED: ['DRAFT'],
};

export function assertLessonStatusTransition(
  current: LessonStatus,
  next: LessonStatus,
): void {
  if (!transitions[current]?.includes(next)) {
    throw new BadRequestException(
      `Invalid lesson status transition: ${current} -> ${next}`,
    );
  }
}
