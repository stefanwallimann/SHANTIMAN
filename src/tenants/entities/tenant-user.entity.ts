import {
  Entity,
  PrimaryColumn,
} from 'typeorm';

@Entity('tenant_users')
export class TenantUser {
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
}
