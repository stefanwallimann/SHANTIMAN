import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

import {
  RegistrationStatus,
} from '../enums/registration-status.enum.js';

@Entity('registration_requests')

@Index([
  'tenantId',
  'email',
])

export class RegistrationRequest {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column()
  email!: string;

  @Column({
    name: 'token_hash',
  })
  tokenHash!: string;

  @Column({
    type: 'enum',
    enum:
      RegistrationStatus,

    default:
      RegistrationStatus.PENDING,
  })
  status!: RegistrationStatus;

  @Column({
    name: 'expires_at',
    type: 'timestamp',
  })
  expiresAt!: Date;

  @Column({
    name: 'accepted_terms',
    default: false,
  })
  acceptedTerms!: boolean;

  @Column({
    name: 'accepted_privacy_policy',
    default: false,
  })
  acceptedPrivacyPolicy!: boolean;

  @Column({
    name: 'completed_at',
    nullable: true,
    type: 'timestamp',
  })
  completedAt?: Date;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
