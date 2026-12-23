import { BadRequestException } from '@nestjs/common';

export type CourseStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'ARCHIVED'
  | 'CANCELLED';

const transitions: Record<CourseStatus, CourseStatus[]> = {
  DRAFT: ['PUBLISHED'],
  PUBLISHED: ['DRAFT', 'ARCHIVED', 'CANCELLED'],
  ARCHIVED: ['DRAFT'],
  CANCELLED: ['DRAFT'],
};

export function assertCourseStatusTransition(
  current: CourseStatus,
  next: CourseStatus,
): void {
  if (!transitions[current]?.includes(next)) {
    throw new BadRequestException(
      `Invalid course status transition: ${current} -> ${next}`,
    );
  }
}
