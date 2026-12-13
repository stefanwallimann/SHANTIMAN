import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { RegistrationService }
  from './registration.service.js';

import { RegistrationRequest }
  from './entities/registration-request.entity.js';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';

import { RegistrationStatus }
  from './enums/registration-status.enum.js';

import { UsersService }
  from '../users/users.service.js';

import { EmailVerificationsService }
  from '../email-verifications/email-verifications.service.js';

import { AuditService }
  from '../audit/audit.service.js';

describe('RegistrationService', () => {
  let service: RegistrationService;

  beforeEach(async () => {
    const module =
      await Test.createTestingModule({
        providers: [
          RegistrationService,

          {
            provide:
              getRepositoryToken(
                RegistrationRequest,
              ),
            useValue: {},
          },

          {
            provide:
              getRepositoryToken(
                TenantUser,
              ),
            useValue: {},
          },

          {
            provide: UsersService,
            useValue: {
              findByEmail: async () => null,
            },
          },

          {
            provide:
              EmailVerificationsService,

            useValue: {
              createVerification:
                async () => ({
                  token:
                    'test-token',
                }),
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
        RegistrationService,
      );
  });

  it(
    'should be defined',
    () => {
      expect(service)
        .toBeDefined();
    },
  );

  it(
    'should return invalid when token is not found',
    async () => {

      service.findByToken =
        async () => null as any;

      const result =
        await service.validateToken(
          'invalid',
        );

      expect(
        result.valid,
      ).toBe(false);
    },
  );

  it(
    'should return valid for pending non expired token',
    async () => {

      service.findByToken =
        async () =>
          ({
            status:
              RegistrationStatus.PENDING,

            expiresAt:
              new Date(
                Date.now()
                + 60_000,
              ),
          } as any);

      const result =
        await service.validateToken(
          'valid',
        );

      expect(
        result.valid,
      ).toBe(true);
    },
  );

  it(
    'should return invalid for expired token',
    async () => {

      service.findByToken =
        async () =>
          ({
            status:
              RegistrationStatus.PENDING,

            expiresAt:
              new Date(
                Date.now()
                - 60_000,
              ),
          } as any);

      const result =
        await service.validateToken(
          'expired',
        );

      expect(
        result.valid,
      ).toBe(false);
    },
  );

  it(
    'should return invalid for completed token',
    async () => {

      service.findByToken =
        async () =>
          ({
            status:
              RegistrationStatus.COMPLETED,

            expiresAt:
              new Date(
                Date.now()
                + 60_000,
              ),
          } as any);

      const result =
        await service.validateToken(
          'completed',
        );

      expect(
        result.valid,
      ).toBe(false);
    },
  );
});
