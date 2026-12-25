import {
  Column,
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

  /** Set only for BUSINESS_OWNER; each rank exists once per studio. */
  @Column({
    name: 'owner_rank',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  ownerRank?: 'PRIMARY' | 'SECONDARY' | null;
}
