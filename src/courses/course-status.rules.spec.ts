import { describe, it, expect } from 'vitest';

import {
  assertCourseStatusTransition,
  CourseStatus,
} from './course-status.rules.js';

describe('Course status transitions', () => {
  const allowed: Array<[CourseStatus, CourseStatus]> = [
    ['DRAFT', 'PUBLISHED'],
    ['PUBLISHED', 'DRAFT'],
    ['PUBLISHED', 'ARCHIVED'],
    ['PUBLISHED', 'CANCELLED'],
    ['ARCHIVED', 'DRAFT'],
    ['CANCELLED', 'DRAFT'],
  ];

  for (const [current, next] of allowed) {
    it(`allows ${current} -> ${next}`, () => {
      expect(() =>
        assertCourseStatusTransition(current, next),
      ).not.toThrow();
    });
  }

  const rejected: Array<[CourseStatus, CourseStatus]> = [
    ['DRAFT', 'CANCELLED'],
    ['DRAFT', 'ARCHIVED'],
    ['ARCHIVED', 'PUBLISHED'],
    ['CANCELLED', 'PUBLISHED'],
    ['PUBLISHED', 'PUBLISHED'],
  ];

  for (const [current, next] of rejected) {
    it(`rejects ${current} -> ${next}`, () => {
      expect(() =>
        assertCourseStatusTransition(current, next),
      ).toThrow('Invalid course status transition');
    });
  }
});
