import {
  Module,
} from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  EmailVerification,
} from './entities/email-verification.entity.js';

import {
  EmailVerificationsService,
} from './email-verifications.service.js';

import {
  EmailVerificationsController,
} from './email-verifications.controller.js';

import {
  UsersModule,
} from '../users/users.module.js';

import {
  AuditModule,
} from '../audit/audit.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EmailVerification,
    ]),
    UsersModule,
    AuditModule,
  ],
  controllers: [
    EmailVerificationsController,
  ],

  providers: [
    EmailVerificationsService,
  ],
  exports: [
    EmailVerificationsService,
  ],
})
export class EmailVerificationsModule {}
