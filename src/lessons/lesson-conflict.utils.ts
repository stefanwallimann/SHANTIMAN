export interface LessonSlot {
  startsAt: Date;
  durationMinutes: number;
  location: string | null;
  trainers: Array<{ userId: string; name: string }>;
}

export interface ScheduledLesson extends LessonSlot {
  id: string;
  courseId: string;
  courseTitle: string;
}

export interface LessonConflict {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  startsAt: Date;
  /** Set if the location is taken. */
  location: string | null;
  /** Names of the trainers who are already planned. */
  trainers: string[];
}

export function slotEnd(slot: LessonSlot): number {
  return slot.startsAt.getTime() + slot.durationMinutes * 60_000;
}

function overlaps(a: LessonSlot, b: LessonSlot): boolean {
  return a.startsAt.getTime() < slotEnd(b) && b.startsAt.getTime() < slotEnd(a);
}

function normalized(location: string | null): string {
  return (location ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Conflict: same trainer or same location at the same time. */
export function findLessonConflicts(
  planned: LessonSlot[],
  existing: ScheduledLesson[],
): LessonConflict[] {
  return existing.flatMap((lesson) => {
    const slots = planned.filter(slot => overlaps(slot, lesson));
    const trainerIds = new Set(
      slots.flatMap(slot => slot.trainers.map(({ userId }) => userId)),
    );
    const trainers = lesson.trainers
      .filter(({ userId }) => trainerIds.has(userId))
      .map(({ name }) => name);
    const place = normalized(lesson.location);
    const sameLocation = place !== '' &&
      slots.some(slot => normalized(slot.location) === place);

    if (!sameLocation && trainers.length === 0) return [];

    return [{
      lessonId: lesson.id,
      courseId: lesson.courseId,
      courseTitle: lesson.courseTitle,
      startsAt: lesson.startsAt,
      location: sameLocation ? lesson.location : null,
      trainers,
    }];
  });
}
