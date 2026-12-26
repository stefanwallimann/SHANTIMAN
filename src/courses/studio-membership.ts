import { EntityManager } from 'typeorm';

/** Without a system role a user could not log in, so they become a MEMBER. */
export async function ensureSystemRole(
  manager: EntityManager, tenantId: string, userId: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO tenant_user_roles (tenant_id, user_id, role_id)
     SELECT $1, $2, id FROM roles
     WHERE name = 'MEMBER'
       AND tenant_id IS NULL
       AND is_system_role = true
       AND NOT EXISTS (
         SELECT 1 FROM tenant_user_roles tur
         INNER JOIN roles r ON r.id = tur.role_id
         WHERE tur.tenant_id = $1 AND tur.user_id = $2
           AND r.is_system_role = true
       )
     ON CONFLICT DO NOTHING`,
    [tenantId, userId],
  );
}

/** Makes the user a member of the studio, also again after it had ended. */
export async function admitToStudio(
  manager: EntityManager, tenantId: string, userId: string,
): Promise<void> {
  await manager.query(
    `INSERT INTO tenant_users (tenant_id, user_id) VALUES ($1, $2)
     ON CONFLICT (tenant_id, user_id)
     DO UPDATE SET status = 'ACTIVE', ended_at = NULL
     WHERE tenant_users.status = 'ENDED'`,
    [tenantId, userId],
  );
  await ensureSystemRole(manager, tenantId, userId);
}
