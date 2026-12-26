import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToMany,
  JoinTable,
  Index,
} from 'typeorm';

import { Role } from '../../roles/entities/role.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Email and password are null only for a person without login. */
  @Index()
  @Column({ unique: true, nullable: true })
  email!: string;

  @Column({ nullable: true })
  passwordHash!: string;

  /** Set for a person without login: the only studio that knows them. */
  @Column({
    name: 'managed_by_tenant_id',
    type: 'uuid',
    nullable: true,
    select: false,
  })
  managedByTenantId?: string | null;

  @Column({ length: 100 })
  firstName!: string;

  @Column({ length: 100 })
  lastName!: string;

  @Index()
  @Column({
    length: 50,
    unique: true,
    nullable: true,
  })
  username?: string;

  @Column({ default: 'de' })
  language!: string;

  @Column({ default: 'Europe/Zurich' })
  timezone!: string;

  @Column({ default: false })
  emailVerified!: boolean;

  @Column({ default: true })
  isActive!: boolean;

  @Column({
    type: 'timestamp',
    nullable: true,
  })
  lastLoginAt?: Date;

  @ManyToMany(() => Role)
  @JoinTable({
    name: 'user_roles',
  })
  roles!: Role[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn({
    name: 'deleted_at',
    nullable: true,
  })
  deletedAt?: Date;
}
