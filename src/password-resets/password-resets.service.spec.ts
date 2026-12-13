import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  PasswordResetsService,
} from './password-resets.service.js';

import {
  PasswordReset,
} from './entities/password-reset.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

describe(
  'PasswordResetsService',
  () => {

    let service:
      PasswordResetsService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [
              PasswordResetsService,
              {
                provide:
                  getRepositoryToken(
                    PasswordReset,
                  ),
                useValue: {},
              },

              {
                provide:
                  UsersService,
                useValue: {
                  updatePassword:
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
            PasswordResetsService,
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
