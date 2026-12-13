import {
  Module,
} from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  PasswordReset,
} from './entities/password-reset.entity.js';

import {
  PasswordResetsService,
} from './password-resets.service.js';

import {
  PasswordResetsController,
} from './password-resets.controller.js';

import {
  UsersModule,
} from '../users/users.module.js';

import {
  AuditModule,
} from '../audit/audit.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PasswordReset,
    ]),
    UsersModule,
    AuditModule,
  ],

  controllers: [
    PasswordResetsController,
  ],

  providers: [
    PasswordResetsService,
  ],

  exports: [
    PasswordResetsService,
  ],
})
export class PasswordResetsModule {}
