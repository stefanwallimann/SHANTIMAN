import { EntityManager } from 'typeorm';

import { Tenant } from '../tenants/entities/tenant.entity.js';
import { notify } from './course-notifications.js';
import { NotificationType } from './enums/notification-type.enum.js';

/** Tells the owners of a registered studio what the platform decided. */
export async function notifyStudioDecision(
  manager: EntityManager, studio: Pick<Tenant, 'id' | 'name'>,
  approved: boolean, actorId: string,
): Promise<void> {
  const owners: Array<{ userId: string }> = await manager.query(
    `SELECT tur.user_id AS "userId" FROM tenant_user_roles tur
     INNER JOIN roles r ON r.id = tur.role_id AND r.is_system_role
     WHERE tur.tenant_id = $1 AND r.name = 'BUSINESS_OWNER'`,
    [studio.id],
  );
  await notify(
    manager, { id: null, tenantId: studio.id },
    owners.map(({ userId }) => userId), actorId,
    approved ? {
      type: NotificationType.STUDIO_APPROVED,
      title: 'Studio freigegeben',
      message: `Dein Studio «${studio.name}» ist freigegeben. ` +
        'Melde dich neu an, um es zu verwalten.',
    } : {
      type: NotificationType.STUDIO_REJECTED,
      title: 'Studio abgelehnt',
      message: `Deine Registrierung des Studios «${studio.name}» wurde ` +
        'abgelehnt.',
    },
  );
}
