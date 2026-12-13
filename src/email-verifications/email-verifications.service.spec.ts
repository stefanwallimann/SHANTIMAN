import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  EmailVerificationsService,
} from './email-verifications.service.js';

import {
  EmailVerification,
} from './entities/email-verification.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

describe(
  'EmailVerificationsService',
  () => {

    let service:
      EmailVerificationsService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [
              EmailVerificationsService,

              {
                provide:
                  getRepositoryToken(
                    EmailVerification,
                  ),
                useValue: {},
              },

              {
                provide:
                  UsersService,
                useValue: {
                  markEmailVerified:
                    async () => null,
                },
              },

              {
                provide:
                  AuditService,

                useValue: {
                  log:
                    async () => null,
                },
              },
            ],
          }).compile();

        service =
          module.get(
            EmailVerificationsService,
          );
      },
    );

    it(
      'should be defined',
      () => {

        expect(service)
          .toBeDefined();
      },
    );
  },
);
