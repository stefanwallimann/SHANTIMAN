import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  RegistrationRequest,
} from './entities/registration-request.entity.js';

import {
  TenantUser,
} from '../tenants/entities/tenant-user.entity.js';

import {
  UsersModule,
} from '../users/users.module.js';

import {
  EmailVerificationsModule,
} from '../email-verifications/email-verifications.module.js';

import {
  AuditModule,
} from '../audit/audit.module.js';

import {
  RegistrationService,
} from './registration.service.js';

import {
  RegistrationController,
} from './registration.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RegistrationRequest,
      TenantUser,
    ]),

    UsersModule,
    EmailVerificationsModule,
    AuditModule,
  ],

  controllers: [
    RegistrationController,
  ],

  providers: [
    RegistrationService,
  ],

  exports: [
    RegistrationService,
  ],
})
export class RegistrationModule {}
