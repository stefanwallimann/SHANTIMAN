import { describe, it, expect } from 'vitest';

import {
  assertLessonStatusTransition,
  LessonStatus,
} from './lesson-status.rules.js';

describe('Lesson status transitions', () => {
  const allowed: Array<[LessonStatus, LessonStatus]> = [
    ['DRAFT', 'SCHEDULED'],
    ['SCHEDULED', 'CANCELLED'],
    ['CANCELLED', 'DRAFT'],
    ['SCHEDULED', 'COMPLETED'],
    ['COMPLETED', 'SCHEDULED'],
  ];

  for (const [current, next] of allowed) {
    it(`allows ${current} -> ${next}`, () => {
      expect(() =>
        assertLessonStatusTransition(current, next),
      ).not.toThrow();
    });
  }

  const rejected: Array<[LessonStatus, LessonStatus]> = [
    ['DRAFT', 'COMPLETED'],
    ['DRAFT', 'CANCELLED'],
    ['COMPLETED', 'CANCELLED'],
    ['CANCELLED', 'SCHEDULED'],
    ['COMPLETED', 'DRAFT'],
    ['SCHEDULED', 'DRAFT'],
    ['SCHEDULED', 'SCHEDULED'],
  ];

  for (const [current, next] of rejected) {
    it(`rejects ${current} -> ${next}`, () => {
      expect(() =>
        assertLessonStatusTransition(current, next),
      ).toThrow('Invalid lesson status transition');
    });
  }
});
