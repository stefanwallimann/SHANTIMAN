import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToMany,
  JoinTable,
} from 'typeorm';

import { Permission } from '../../permissions/entities/permission.entity.js';

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
    nullable: true,
  })
  tenantId: string | null;

  @Column({
    name: 'is_system_role',
    type: 'boolean',
    default: true,
  })
  isSystemRole: boolean;

  @Column({
    nullable: true,
    type: 'text',
  })
  description?: string;

  @ManyToMany(() => Permission)
  @JoinTable({
    name: 'role_permissions',
    joinColumn: {
      name: 'role_id',
      referencedColumnName: 'id',
    },
    inverseJoinColumn: {
      name: 'permission_id',
      referencedColumnName: 'id',
    },
  })
  permissions: Permission[];
}
