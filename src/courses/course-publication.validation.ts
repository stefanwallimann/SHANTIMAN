import { BadRequestException } from '@nestjs/common';
import type { Course } from './entities/course.entity.js';

function validDate(value: string | null | undefined): boolean {
  if (value == null) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

function validTime(value: string | null | undefined): boolean {
  return value == null || /^([01]\d|2[0-3]):[0-5]\d(?::00)?$/.test(value);
}

function required(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.length > 0;
}

function validWeekdays(days: number[] | null | undefined): boolean {
  return Array.isArray(days) && days.length > 0 &&
    days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7) &&
    new Set(days).size === days.length;
}

/** Validate all supplied dates even for drafts; enforce completeness for published courses. */
export function validateCoursePublication(
  course: Course,
  explicitDurationForFirstPublication: boolean,
  recurringScheduleValidated = false,
): void {
  for (const date of [course.startDate, course.endDate, course.executionDate]) {
    if (!validDate(date)) throw new BadRequestException('Invalid calendar date');
  }
  for (const time of [course.startTime, course.endTime]) {
    if (!validTime(time)) throw new BadRequestException('Invalid course time');
  }
  if (course.startDate && course.endDate && course.endDate < course.startDate) {
    throw new BadRequestException('End date precedes start date');
  }
  if (course.weekdays != null && !validWeekdays(course.weekdays)) {
    throw new BadRequestException('Invalid weekdays');
  }
  if (!course.isPublished) return;

  switch (course.courseType) {
    case 'UNLIMITED':
    case 'LIMITED':
      if (course.courseType === 'LIMITED' &&
          (!required(course.startDate) || !required(course.endDate))) {
        throw new BadRequestException('Course period is required');
      }
      if (!validWeekdays(course.weekdays) || !required(course.startTime) ||
          !Number.isInteger(course.durationMinutes) || course.durationMinutes <= 0 ||
          !explicitDurationForFirstPublication) {
        throw new BadRequestException('Weekly schedule and explicit duration required');
      }
      break;
    case 'SINGLE':
      if (!required(course.executionDate) || !required(course.startTime) ||
          !required(course.endTime) || course.endTime! <= course.startTime!) {
        throw new BadRequestException('Valid single execution date and time range required');
      }
      break;
    case 'RECURRING':
      // Fail closed until F6-C3 supports atomic validation of schedule entries.
      if (!recurringScheduleValidated) {
        throw new BadRequestException('Recurring publication requires transactional schedule validation');
      }
      break;
    default:
      throw new BadRequestException('Unknown course type');
  }
}
