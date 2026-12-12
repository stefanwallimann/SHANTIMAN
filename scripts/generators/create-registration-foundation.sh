#!/bin/bash

set -e

mkdir -p src/registration/entities
mkdir -p src/registration/enums

cat > src/registration/enums/registration-status.enum.ts <<'ENUM'
export enum RegistrationStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}
ENUM

cat > src/registration/entities/registration-request.entity.ts <<'ENTITY'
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
ENTITY

cat > src/registration/registration.service.ts <<'SERVICE'
import {
  Injectable,
} from '@nestjs/common';

@Injectable()
export class RegistrationService {

  async createRequest() {
    throw new Error(
      'Not implemented',
    );
  }

  async findByToken() {
    throw new Error(
      'Not implemented',
    );
  }

  async markCompleted() {
    throw new Error(
      'Not implemented',
    );
  }
}
SERVICE

cat > src/registration/registration.module.ts <<'MODULE'
import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  RegistrationRequest,
} from './entities/registration-request.entity.js';

import {
  RegistrationService,
} from './registration.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RegistrationRequest,
    ]),
  ],

  providers: [
    RegistrationService,
  ],

  exports: [
    RegistrationService,
  ],
})
export class RegistrationModule {}
MODULE

echo "✅ Registration foundation created"

