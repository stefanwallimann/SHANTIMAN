import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tenant_staff')
export class TenantStaff {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'display_name',
  })
  displayName!: string;

  @Column({
    name: 'title',
    nullable: true,
  })
  title?: string;

  @Column({
    name: 'bio',
    type: 'text',
    nullable: true,
  })
  bio?: string;

  @Column({
    name: 'profile_image_url',
    nullable: true,
    type: 'text',
  })
  profileImageUrl?: string;

  @Column({
    name: 'email',
    nullable: true,
  })
  email?: string;

  @Column({
    name: 'phone',
    nullable: true,
  })
  phone?: string;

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
