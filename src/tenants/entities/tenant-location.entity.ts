import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tenant_locations')
export class TenantLocation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'name',
  })
  name!: string;

  @Column({
    name: 'description',
    type: 'text',
    nullable: true,
  })
  description?: string;

  @Column({
    name: 'street',
    nullable: true,
  })
  street?: string;

  @Column({
    name: 'zip_code',
    nullable: true,
  })
  zipCode?: string;

  @Column({
    name: 'city',
    nullable: true,
  })
  city?: string;

  @Column({
    name: 'country',
    nullable: true,
  })
  country?: string;

  @Column({
    name: 'is_online',
    default: false,
  })
  isOnline!: boolean;

  @Column({
    name: 'is_active',
    default: true,
  })
  isActive!: boolean;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
