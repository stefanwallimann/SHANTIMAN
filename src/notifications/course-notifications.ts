import { EntityManager } from 'typeorm';

import { CourseEnrollment } from '../courses/entities/course-enrollment.entity.js';
import { Course } from '../courses/entities/course.entity.js';
import { Lesson } from '../lessons/entities/lesson.entity.js';
import { Notification } from './entities/notification.entity.js';
import { NotificationStatus } from './enums/notification-status.enum.js';
import { NotificationType } from './enums/notification-type.enum.js';

/**
 * In-app notifications of the course domain (F6.16, F6.17).
 *
 * Every function takes the manager of the transaction that makes the change,
 * so the change and its notifications are stored together or not at all. The
 * entries are stored as SENT: reading them in the app is the delivery, and a
 * later email worker must not pick them up as PENDING.
 */

type CourseRef = Pick<Course, 'id' | 'tenantId' | 'title'>;
type Origin = Pick<Course, 'tenantId'> & { id: string | null };
type LessonRef = Pick<Lesson, 'startsAt' | 'locationOverride'>;

interface Content {
  type: NotificationType;
  title: string;
  message: string;
}

export async function notify(
  manager: EntityManager,
  course: Origin,
  userIds: Array<string | null>,
  actorId: string,
  content: Content,
): Promise<void> {
  const candidates = [...new Set(userIds)].filter(
    (userId): userId is string => userId !== null && userId !== actorId,
  );
  if (candidates.length === 0) return;

  // Nobody could read the notifications of a person without login.
  const withoutLogin: Array<{ id: string }> = await manager.query(
    `SELECT id FROM users
     WHERE id = ANY($1::uuid[]) AND managed_by_tenant_id IS NOT NULL`,
    [candidates],
  );
  const recipients = candidates.filter(
    userId => !withoutLogin.some(({ id }) => id === userId),
  );
  if (recipients.length === 0) return;

  const sentAt = new Date();
  await manager.insert(Notification, recipients.map(userId => ({
    ...content,
    tenantId: course.tenantId,
    courseId: course.id,
    userId,
    status: NotificationStatus.SENT,
    sentAt,
  })));
}

/** Members do not see draft courses, so nothing is reported about them. */
async function notifyParticipants(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status'>,
  actorId: string,
  content: () => Promise<Content>,
): Promise<void> {
  if (course.status !== 'PUBLISHED') return;

  const participants = await manager.find(CourseEnrollment, {
    select: { id: true, userId: true },
    where: {
      tenantId: course.tenantId, courseId: course.id, status: 'APPROVED',
    },
  });
  if (participants.length === 0) return;

  await notify(
    manager, course, participants.map(({ userId }) => userId),
    actorId, await content(),
  );
}

async function dateFormatter(
  manager: EntityManager, tenantId: string,
): Promise<(date: Date) => string> {
  const [tenant]: Array<{ timezone: string }> = await manager.query(
    'SELECT timezone FROM tenants WHERE id = $1', [tenantId],
  );
  const format = new Intl.DateTimeFormat('de-CH', {
    timeZone: tenant?.timezone ?? 'Europe/Zurich',
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  return date => format.format(date);
}

/** Tells those who decide: owners and the responsible trainer. */
export async function notifyEnrollmentRequested(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'responsibleTrainerId'>,
  userId: string,
): Promise<void> {
  const deciders: Array<{ userId: string }> = await manager.query(
    `SELECT DISTINCT tur.user_id AS "userId"
     FROM tenant_user_roles tur
     INNER JOIN roles r ON r.id = tur.role_id AND r.is_system_role
     WHERE tur.tenant_id = $1
       AND (r.name = 'BUSINESS_OWNER'
         OR (r.name = 'STAFF_MEMBER' AND tur.user_id = $2))`,
    [course.tenantId, course.responsibleTrainerId],
  );
  const [user]: Array<{ name: string }> = await manager.query(
    `SELECT concat_ws(' ', "firstName", "lastName") AS name
     FROM users WHERE id = $1`,
    [userId],
  );

  await notify(
    manager, course, deciders.map(decider => decider.userId), userId,
    {
      type: NotificationType.ENROLLMENT_REQUESTED,
      title: 'Neuer Antrag',
      message:
        `${user?.name || 'Ein Mitglied'} möchte am Kurs «${course.title}» teilnehmen.`,
    },
  );
}

/** Also used for direct admission, which needs no request. */
export async function notifyEnrollmentApproved(
  manager: EntityManager, course: CourseRef,
  userId: string | null, actorId: string,
): Promise<void> {
  await notify(manager, course, [userId], actorId, {
    type: NotificationType.ENROLLMENT_APPROVED,
    title: 'Teilnahme bestätigt',
    message: `Du nimmst am Kurs «${course.title}» teil.`,
  });
}

export async function notifyEnrollmentRejected(
  manager: EntityManager, course: CourseRef,
  userId: string | null, actorId: string, reason: string | null,
): Promise<void> {
  await notify(manager, course, [userId], actorId, {
    type: NotificationType.ENROLLMENT_REJECTED,
    title: 'Antrag abgelehnt',
    message: `Dein Antrag für den Kurs «${course.title}» wurde abgelehnt.` +
      (reason ? ` Begründung: ${reason}` : ''),
  });
}

export async function notifyEnrollmentEnded(
  manager: EntityManager, course: CourseRef,
  userId: string | null, actorId: string,
): Promise<void> {
  await notify(manager, course, [userId], actorId, {
    type: NotificationType.ENROLLMENT_ENDED,
    title: 'Teilnahme beendet',
    message: `Deine Teilnahme am Kurs «${course.title}» wurde beendet.`,
  });
}

/** Tells the member, or the owners when the member left. */
export async function notifyMembershipEnded(
  manager: EntityManager, tenantId: string, userId: string, actorId: string,
): Promise<void> {
  const origin = { id: null, tenantId };
  if (userId !== actorId) {
    const [studio]: Array<{ name: string }> = await manager.query(
      'SELECT name FROM tenants WHERE id = $1', [tenantId],
    );
    await notify(manager, origin, [userId], actorId, {
      type: NotificationType.MEMBERSHIP_ENDED,
      title: 'Mitgliedschaft beendet',
      message: `Das Studio «${studio?.name ?? ''}» hat deine Mitgliedschaft ` +
        'beendet.',
    });
    return;
  }

  const owners: Array<{ userId: string }> = await manager.query(
    `SELECT tur.user_id AS "userId"
     FROM tenant_user_roles tur
     INNER JOIN roles r ON r.id = tur.role_id AND r.is_system_role
     WHERE tur.tenant_id = $1 AND r.name = 'BUSINESS_OWNER'`,
    [tenantId],
  );
  const [user]: Array<{ name: string }> = await manager.query(
    `SELECT concat_ws(' ', "firstName", "lastName") AS name
     FROM users WHERE id = $1`,
    [userId],
  );
  await notify(manager, origin, owners.map(owner => owner.userId), actorId, {
    type: NotificationType.MEMBERSHIP_ENDED,
    title: 'Austritt',
    message: `${user?.name || 'Ein Mitglied'} ist aus dem Studio ausgetreten.`,
  });
}

export async function notifyCapacityReached(
  manager: EntityManager, course: CourseRef,
  userIds: Array<string | null>, actorId: string,
): Promise<void> {
  await notify(manager, course, userIds, actorId, {
    type: NotificationType.ENROLLMENT_REJECTED,
    title: 'Kurs ausgebucht',
    message: `Der Kurs «${course.title}» ist ausgebucht. ` +
      'Dein Antrag wurde deshalb abgelehnt.',
  });
}

export async function notifyCourseClosed(
  manager: EntityManager, course: CourseRef,
  status: 'CANCELLED' | 'ARCHIVED',
  applicants: Array<string | null>,
  participants: Array<string | null>,
  actorId: string,
): Promise<void> {
  const cancelled = status === 'CANCELLED';
  const content = {
    type: cancelled
      ? NotificationType.COURSE_CANCELLED
      : NotificationType.COURSE_ARCHIVED,
    title: cancelled ? 'Kurs abgesagt' : 'Kurs archiviert',
  };
  const text = `Der Kurs «${course.title}» wurde ` +
    `${cancelled ? 'abgesagt' : 'archiviert'}.`;

  await notify(manager, course, applicants, actorId, {
    ...content, message: `${text} Dein Antrag wurde deshalb abgelehnt.`,
  });
  await notify(manager, course, participants, actorId, {
    ...content, message: `${text} Deine Teilnahme ist damit beendet.`,
  });
}

/** Participants cannot read messages of a draft lesson. */
export async function notifyMessagePublished(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status'>,
  message: { subject: string; lessonId: string | null },
  actorId: string,
): Promise<void> {
  if (message.lessonId) {
    const lesson = await manager.findOne(Lesson, {
      select: { id: true, status: true },
      where: {
        tenantId: course.tenantId, courseId: course.id, id: message.lessonId,
      },
    });
    if (!lesson || lesson.status === 'DRAFT') return;
  }

  await notifyParticipants(manager, course, actorId, async () => ({
    type: NotificationType.COURSE_MESSAGE,
    title: 'Neue Nachricht',
    message: `Kurs «${course.title}»: ${message.subject}`,
  }));
}

/** Default location changed: affects scheduled lessons without their own. */
export async function notifyCourseLocationChanged(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status' | 'defaultLocation'>,
  actorId: string,
): Promise<void> {
  const [{ affected }]: Array<{ affected: boolean }> = await manager.query(
    `SELECT EXISTS (
       SELECT 1 FROM lessons
       WHERE tenant_id = $1 AND course_id = $2 AND status = 'SCHEDULED'
         AND location_override IS NULL AND starts_at > now()
     ) AS affected`,
    [course.tenantId, course.id],
  );
  if (!affected) return;

  await notifyParticipants(manager, course, actorId, async () => ({
    type: NotificationType.LESSON_CHANGED,
    title: 'Neuer Kursort',
    message: `Der Ort des Kurses «${course.title}» hat sich geändert. ` +
      `Neuer Ort: ${course.defaultLocation || 'noch offen'}. ` +
      'Lektionen mit eigenem Ort sind nicht betroffen.',
  }));
}

/** Reports a new start or location of a scheduled lesson. */
export async function notifyLessonChanged(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status' | 'defaultLocation'>,
  before: LessonRef,
  after: LessonRef,
  actorId: string,
): Promise<void> {
  const location = (lesson: LessonRef) =>
    lesson.locationOverride ?? course.defaultLocation;
  const moved = before.startsAt.getTime() !== after.startsAt.getTime();
  const relocated = location(before) !== location(after);
  const latest = Math.max(before.startsAt.getTime(), after.startsAt.getTime());
  if ((!moved && !relocated) || latest <= Date.now()) return;

  await notifyParticipants(manager, course, actorId, async () => {
    const format = await dateFormatter(manager, course.tenantId);
    return {
      type: NotificationType.LESSON_CHANGED,
      title: moved ? 'Lektion verschoben' : 'Neuer Ort für eine Lektion',
      message:
        `Kurs «${course.title}», Lektion vom ${format(before.startsAt)}.` +
        (moved ? ` Neuer Termin: ${format(after.startsAt)}.` : '') +
        (relocated ? ` Neuer Ort: ${location(after) || 'noch offen'}.` : ''),
    };
  });
}

export async function notifyLessonCancelled(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status'>,
  lesson: LessonRef,
  actorId: string,
): Promise<void> {
  if (lesson.startsAt.getTime() <= Date.now()) return;

  await notifyParticipants(manager, course, actorId, async () => {
    const format = await dateFormatter(manager, course.tenantId);
    return {
      type: NotificationType.LESSON_CANCELLED,
      title: 'Lektion abgesagt',
      message: `Kurs «${course.title}»: Die Lektion vom ` +
        `${format(lesson.startsAt)} findet nicht statt.`,
    };
  });
}

/** Sent on release, because members do not see the draft. */
export async function notifyReplacementReleased(
  manager: EntityManager,
  course: CourseRef & Pick<Course, 'status' | 'defaultLocation'>,
  lesson: LessonRef,
  originalStartsAt: Date,
  actorId: string,
): Promise<void> {
  if (lesson.startsAt.getTime() <= Date.now()) return;

  await notifyParticipants(manager, course, actorId, async () => {
    const format = await dateFormatter(manager, course.tenantId);
    const location = lesson.locationOverride ?? course.defaultLocation;
    return {
      type: NotificationType.LESSON_REPLACEMENT,
      title: 'Nachholtermin',
      message: `Kurs «${course.title}»: Die abgesagte Lektion vom ` +
        `${format(originalStartsAt)} wird nachgeholt. ` +
        `Neuer Termin: ${format(lesson.startsAt)}.` +
        (location ? ` Ort: ${location}.` : ''),
    };
  });
}
