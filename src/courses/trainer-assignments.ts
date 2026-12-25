import { EntityManager } from 'typeorm';

/**
 * Removes a user as trainer of one course, or of all courses of the studio.
 * Lessons that are completed or already in the past keep their trainer as
 * history. Returns the number of removed course assignments.
 *
 * course_trainers goes first: assigning lesson trainers locks those rows, so
 * a concurrent assignment is committed and visible before the second delete.
 */
export async function removeTrainerAssignments(
  manager: EntityManager,
  tenantId: string,
  userId: string,
  courseId: string | null = null,
): Promise<number> {
  const [, removed]: [unknown[], number] = await manager.query(
    `DELETE FROM course_trainers
     WHERE tenant_id = $1 AND user_id = $2
       AND ($3::uuid IS NULL OR course_id = $3)`,
    [tenantId, userId, courseId],
  );

  await manager.query(
    `DELETE FROM lesson_trainers lt
     USING lessons l
     WHERE l.tenant_id = lt.tenant_id AND l.id = lt.lesson_id
       AND lt.tenant_id = $1 AND lt.user_id = $2
       AND ($3::uuid IS NULL OR lt.course_id = $3)
       AND l.status <> 'COMPLETED' AND l.starts_at > now()`,
    [tenantId, userId, courseId],
  );

  return removed;
}
