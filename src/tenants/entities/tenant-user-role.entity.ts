import {
  Entity,
  PrimaryColumn,
} from 'typeorm';

@Entity('tenant_user_roles')
export class TenantUserRole {
  @PrimaryColumn({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @PrimaryColumn({
    name: 'role_id',
    type: 'uuid',
  })
  roleId!: string;
}
