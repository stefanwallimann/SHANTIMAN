import { describe, expect, it } from 'vitest';
import {
  findLessonConflicts, LessonSlot, ScheduledLesson,
} from './lesson-conflict.utils.js';

const anna = { userId: 'a', name: 'Anna Muster' };
const beat = { userId: 'b', name: 'Beat Muster' };

const slot = (values: Partial<LessonSlot> = {}): LessonSlot => ({
  startsAt: new Date('2027-01-10T18:00:00Z'),
  durationMinutes: 60,
  location: 'Saal 1',
  trainers: [anna],
  ...values,
});
const lesson = (values: Partial<ScheduledLesson> = {}): ScheduledLesson => ({
  ...slot(), id: 'l', courseId: 'c', courseTitle: 'Yoga', ...values,
});

describe('findLessonConflicts', () => {
  it('reports the same trainer in another location', () => {
    expect(findLessonConflicts([slot()], [
      lesson({ location: 'Park', trainers: [anna, beat] }),
    ])).toEqual([expect.objectContaining({
      lessonId: 'l', location: null, trainers: ['Anna Muster'],
    })]);
  });

  it('reports the same location, ignoring case and spaces', () => {
    expect(findLessonConflicts([slot({ location: ' saal  1' })], [
      lesson({ trainers: [beat] }),
    ])).toEqual([expect.objectContaining({ location: 'Saal 1', trainers: [] })]);
  });

  it.each([
    ['other trainer and location', { location: 'Park', trainers: [beat] }],
    ['no location on both sides', { location: null, trainers: [] }],
    ['directly afterwards', { startsAt: new Date('2027-01-10T19:00:00Z') }],
    ['directly before', { startsAt: new Date('2027-01-10T17:00:00Z') }],
  ])('ignores %s', (_name, values) => {
    const planned = slot('location' in values && values.location === null
      ? { location: null } : {});
    expect(findLessonConflicts([planned], [lesson(values)])).toEqual([]);
  });

  it('checks every planned date and names a lesson once', () => {
    const later = new Date('2027-01-17T18:30:00Z');
    expect(findLessonConflicts(
      [slot(), slot({ startsAt: new Date('2027-01-17T18:00:00Z') })],
      [lesson({ startsAt: later })],
    )).toHaveLength(1);
  });
});
