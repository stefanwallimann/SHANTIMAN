import { describe, it, expect } from 'vitest';
import {
  assertEnrollmentStatusTransition,
  type EnrollmentStatus,
} from './course-enrollment-status.rules.js';

describe('Enrollment status transitions', () => {
  const allowed: [EnrollmentStatus, EnrollmentStatus][] = [
    ['PENDING', 'APPROVED'],
    ['PENDING', 'REJECTED'],
    ['PENDING', 'WITHDRAWN'],
    ['APPROVED', 'ENDED'],
  ];

  for (const [from, to] of allowed) {
    it(`allows ${from} -> ${to}`, () => {
      expect(() => assertEnrollmentStatusTransition(from, to))
        .not.toThrow();
    });
  }

  const rejected: [EnrollmentStatus, EnrollmentStatus][] = [
    ['REJECTED', 'PENDING'],
    ['WITHDRAWN', 'APPROVED'],
    ['ENDED', 'APPROVED'],
    ['APPROVED', 'WITHDRAWN'],
    ['PENDING', 'ENDED'],
  ];

  for (const [from, to] of rejected) {
    it(`rejects ${from} -> ${to}`, () => {
      expect(() => assertEnrollmentStatusTransition(from, to))
        .toThrow('Invalid enrollment status transition');
    });
  }
});
