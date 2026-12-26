/**
 * Self-service is what participants do themselves in the app: find the studio,
 * request a course, check in, read messages. A SUPER_ADMIN turns it off for
 * studios that only want to administer their members and courses. Members then
 * have no access to the studio; owners and staff work as before.
 *
 * Stored as tenant_settings.public_registration; without a row it is on.
 */
interface Queryable {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

/** SQL condition; `tenantId` is a column such as `t.id`, never a value. */
export const selfServiceOn = (tenantId: string) => `NOT EXISTS (
  SELECT 1 FROM tenant_settings self_service
  WHERE self_service.tenant_id = ${tenantId}
    AND NOT self_service.public_registration)`;

export async function hasSelfService(
  db: Queryable, tenantId: string,
): Promise<boolean> {
  const off = await db.query(
    `SELECT 1 FROM tenant_settings
     WHERE tenant_id = $1 AND NOT public_registration`,
    [tenantId],
  ) as unknown[];
  return off.length === 0;
}

/** Studios without self-service where the user is neither owner nor staff. */
export async function findClosedStudios(
  db: Queryable, userId: string,
): Promise<string[]> {
  const rows = await db.query(
    `SELECT s.tenant_id AS id FROM tenant_settings s
     WHERE NOT s.public_registration
       AND NOT EXISTS (
         SELECT 1 FROM tenant_user_roles tur
         INNER JOIN roles r ON r.id = tur.role_id
         WHERE tur.tenant_id = s.tenant_id AND tur.user_id = $1
           AND r.is_system_role
           AND r.name IN ('BUSINESS_OWNER', 'STAFF_MEMBER')
       )`,
    [userId],
  ) as Array<{ id: string }>;
  return rows.map(({ id }) => id);
}
