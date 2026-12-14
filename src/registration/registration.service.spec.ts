import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import {
  RegistrationService,
} from './registration.service.js';

describe(
  'RegistrationService',
  () => {

    let service: RegistrationService;

    let repository: any;
    let tenantUsersRepository: any;
    let usersService: any;
    let emailVerificationsService: any;
    let auditService: any;

    beforeEach(() => {

      repository = {
        create: vi.fn(v => v),
        save: vi.fn(v => v),
        find: vi.fn(),
        findOne: vi.fn(),
      };

      tenantUsersRepository = {
        save: vi.fn(),
      };

      usersService = {
        findByEmail: vi.fn(),
        create: vi.fn(),
      };

      emailVerificationsService = {
        createVerification: vi.fn(),
      };

      auditService = {
        log: vi.fn(),
      };

      service =
        new RegistrationService(
          repository,
          tenantUsersRepository,
          usersService,
          emailVerificationsService,
          auditService,
        );
    });

    it(
      'createRequest rejects existing user',
      async () => {

        usersService.findByEmail
          .mockResolvedValue({
            id: 'user-1',
          });

        await expect(
          service.createRequest(
            'tenant',
            'test@test.ch',
          ),
        ).rejects.toThrow(
          ConflictException,
        );
      },
    );

    it(
      'createRequest rejects pending registration',
      async () => {

        usersService.findByEmail
          .mockResolvedValue(
            null,
          );

        repository.findOne
          .mockResolvedValue({
            id: 'pending',
          });

        await expect(
          service.createRequest(
            'tenant',
            'test@test.ch',
          ),
        ).rejects.toThrow(
          ConflictException,
        );
      },
    );

    it(
      'validateToken returns invalid when token missing',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue(
          null,
        );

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
      'validateToken rejects expired token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue({
          status: 'PENDING',

          expiresAt:
            new Date(
              '2020-01-01',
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
      'validateToken accepts valid token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue({
          status: 'PENDING',

          expiresAt:
            new Date(
              '2099-01-01',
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
      'markCompleted returns null when missing',
      async () => {

        repository.findOne
          .mockResolvedValue(
            null,
          );

        const result =
          await service.markCompleted(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'markCompleted updates request',
      async () => {

        const request =
          {
            status:
              'PENDING',
          };

        repository.findOne
          .mockResolvedValue(
            request,
          );

        await service.markCompleted(
          'req-1',
        );

        expect(
          request.completedAt,
        ).toBeDefined();
      },
    );

    it(
      'completeRegistration rejects invalid token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue(
          null,
        );

        await expect(
          service.completeRegistration(
            'invalid',
            'Max',
            'Mustermann',
            'secret',
          ),
        ).rejects.toThrow(
          BadRequestException,
        );
      },
    );

    it(
      'completeRegistration rejects existing user',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue({
          email:
            'test@test.ch',
        } as any);

        usersService.findByEmail
          .mockResolvedValue({
            id: 'existing',
          });

        await expect(
          service.completeRegistration(
            'token',
            'Max',
            'Mustermann',
            'secret',
          ),
        ).rejects.toThrow(
          ConflictException,
        );
      },
    );

    it(
      'completeRegistration creates user',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue({
          id: 'req-1',
          tenantId: 'tenant-1',
          email: 'test@test.ch',
        } as any);

        usersService.findByEmail
          .mockResolvedValue(
            null,
          );

        usersService.create
          .mockResolvedValue({
            id: 'user-1',
          });

        emailVerificationsService
          .createVerification
          .mockResolvedValue({
            token:
              'verification-token',
          });

        vi.spyOn(
          service,
          'markCompleted',
        ).mockResolvedValue(
          {} as any,
        );

        const result =
          await service.completeRegistration(
            'token',
            'Max',
            'Mustermann',
            'secret',
          );

        expect(
          usersService.create,
        ).toHaveBeenCalled();

        expect(
          tenantUsersRepository.save,
        ).toHaveBeenCalled();

        expect(
          auditService.log,
        ).toHaveBeenCalled();

        expect(
          result.success,
        ).toBe(true);
      },
    );
  },
);
