import {
  Column,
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

  /**
   * ENDED keeps the history. Whoever ends a membership must delete the
   * tenant_user_roles of the user in the same transaction.
   */
  @Column({
    type: 'varchar',
    length: 16,
    default: 'ACTIVE',
  })
  status!: 'ACTIVE' | 'ENDED';

  @Column({
    name: 'ended_at',
    type: 'timestamptz',
    nullable: true,
  })
  endedAt!: Date | null;
}
