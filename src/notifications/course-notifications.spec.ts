import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  notifyCourseClosed,
  notifyCourseLocationChanged,
  notifyEnrollmentApproved,
  notifyEnrollmentRejected,
  notifyEnrollmentRequested,
  notifyLessonCancelled,
  notifyLessonChanged,
  notifyMembershipEnded,
  notifyMessagePublished,
  notifyReplacementReleased,
} from './course-notifications.js';

const course = {
  id: 'course', tenantId: 'tenant', title: 'Yoga', status: 'PUBLISHED',
  defaultLocation: 'Studio 1', responsibleTrainerId: 'trainer',
};
const lesson = (startsAt: string, locationOverride: string | null = null) =>
  ({ startsAt: new Date(startsAt), locationOverride });

function setup(participants: Array<string | null> = ['anna', 'ben']) {
  const manager = {
    insert: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn().mockResolvedValue(participants.map(userId => ({ userId }))),
    query: vi.fn().mockResolvedValue([{ timezone: 'Europe/Zurich' }]),
  };
  const sent = () => manager.insert.mock.calls.flatMap(([, rows]) => rows);
  return { manager, db: manager as any, sent };
}

describe('course notifications', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-01T00:00:00Z') });
  });
  afterEach(() => { vi.useRealTimers(); });

  it('tells deciders about a request, but not the applicant', async () => {
    const { db, manager, sent } = setup();
    manager.query
      .mockResolvedValueOnce([{ userId: 'owner' }, { userId: 'anna' }])
      .mockResolvedValueOnce([{ name: 'Anna Muster' }]);

    await notifyEnrollmentRequested(db, course, 'anna');

    expect(sent()).toEqual([expect.objectContaining({
      tenantId: 'tenant', courseId: 'course', userId: 'owner', status: 'SENT',
      type: 'ENROLLMENT_REQUESTED',
      message: 'Anna Muster möchte am Kurs «Yoga» teilnehmen.',
    })]);
  });

  it('reports an ended membership to the other side', async () => {
    const { db, manager, sent } = setup();
    manager.query.mockResolvedValueOnce([{ name: 'Yoga Zug' }]);
    await notifyMembershipEnded(db, 'tenant', 'anna', 'owner');
    manager.query
      .mockResolvedValueOnce([{ userId: 'owner' }, { userId: 'second' }])
      .mockResolvedValueOnce([{ name: 'Anna Muster' }]);
    await notifyMembershipEnded(db, 'tenant', 'anna', 'anna');

    expect(sent()).toMatchObject([
      { userId: 'anna', courseId: null, tenantId: 'tenant', type: 'MEMBERSHIP_ENDED' },
      { userId: 'owner', message: 'Anna Muster ist aus dem Studio ausgetreten.' },
      { userId: 'second' },
    ]);
  });

  it('skips the actor and deleted users', async () => {
    const { db, manager } = setup();
    await notifyEnrollmentApproved(db, course, 'owner', 'owner');
    await notifyEnrollmentApproved(db, course, null, 'owner');
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('adds the reason of a rejection', async () => {
    const { db, sent } = setup();
    await notifyEnrollmentRejected(db, course, 'anna', 'owner', 'Zu spät');
    await notifyEnrollmentRejected(db, course, 'anna', 'owner', null);
    expect(sent()[0].message).toContain('Begründung: Zu spät');
    expect(sent()[1].message).not.toContain('Begründung');
  });

  it('distinguishes applicants and participants of a closed course', async () => {
    const { db, sent } = setup();
    await notifyCourseClosed(
      db, course, 'CANCELLED', ['anna'], ['ben'], 'owner',
    );
    expect(sent().map(({ userId, message }) => [userId, message])).toEqual([
      ['anna', 'Der Kurs «Yoga» wurde abgesagt. Dein Antrag wurde deshalb abgelehnt.'],
      ['ben', 'Der Kurs «Yoga» wurde abgesagt. Deine Teilnahme ist damit beendet.'],
    ]);
  });

  it('reports a moved lesson in studio time', async () => {
    const { db, sent } = setup();
    await notifyLessonChanged(
      db, course, lesson('2027-01-11T17:00:00Z'),
      lesson('2027-07-12T17:00:00Z'), 'owner',
    );
    expect(sent()).toHaveLength(2);
    expect(sent()[0].title).toBe('Lektion verschoben');
    expect(sent()[0].message).toMatch(/11\. Januar 2027.*18:00/);
    expect(sent()[0].message).toMatch(/12\. Juli 2027.*19:00/);
    expect(sent()[0].message).not.toContain('Neuer Ort');
  });

  it('compares the effective location', async () => {
    const { db, sent } = setup();
    const date = '2027-01-11T17:00:00Z';
    await notifyLessonChanged(
      db, course, lesson(date), lesson(date, 'Studio 1'), 'owner',
    );
    expect(sent()).toEqual([]);

    await notifyLessonChanged(
      db, course, lesson(date), lesson(date, 'Park'), 'owner',
    );
    expect(sent()[0].message).toContain('Neuer Ort: Park.');
  });

  it('stays silent about past lessons and draft courses', async () => {
    const { db, manager } = setup();
    const future = lesson('2027-01-11T17:00:00Z');
    const past = lesson('2026-12-11T17:00:00Z');

    await notifyLessonCancelled(db, course, past, 'owner');
    await notifyLessonChanged(
      db, course, past, { ...past, locationOverride: 'Park' }, 'owner',
    );
    await notifyLessonCancelled(
      db, { ...course, status: 'DRAFT' }, future, 'owner',
    );
    expect(manager.insert).not.toHaveBeenCalled();

    await notifyLessonCancelled(db, course, future, 'owner');
    expect(manager.insert).toHaveBeenCalledOnce();
  });

  it('reports a message unless its lesson is a draft', async () => {
    const { db, manager, sent } = setup(['anna']);
    const message = { subject: 'Bitte Matte mitbringen', lessonId: 'lesson' };

    manager.findOne.mockResolvedValueOnce({ status: 'DRAFT' });
    await notifyMessagePublished(db, course, message, 'owner');
    expect(sent()).toEqual([]);

    manager.findOne.mockResolvedValueOnce({ status: 'SCHEDULED' });
    await notifyMessagePublished(db, course, message, 'owner');
    await notifyMessagePublished(
      db, course, { ...message, lessonId: null }, 'owner',
    );
    expect(sent().map(row => row.message)).toEqual([
      'Kurs «Yoga»: Bitte Matte mitbringen',
      'Kurs «Yoga»: Bitte Matte mitbringen',
    ]);
  });

  it('names the original date of a replacement lesson', async () => {
    const { db, sent } = setup(['anna']);
    await notifyReplacementReleased(
      db, course, lesson('2027-01-20T17:00:00Z', 'Park'),
      new Date('2027-01-11T17:00:00Z'), 'owner',
    );
    expect(sent()[0].message).toMatch(/11\. Januar.*nachgeholt.*20\. Januar.*Ort: Park\./);
  });

  it('reports a new default location only if lessons are affected', async () => {
    const { db, manager, sent } = setup(['anna']);
    manager.query.mockResolvedValueOnce([{ affected: false }]);
    await notifyCourseLocationChanged(db, course, 'owner');
    expect(sent()).toEqual([]);

    manager.query.mockResolvedValueOnce([{ affected: true }]);
    await notifyCourseLocationChanged(db, course, 'owner');
    expect(sent()[0].message).toContain('Neuer Ort: Studio 1.');
  });
});
