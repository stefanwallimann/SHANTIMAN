import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BadRequestException,
} from '@nestjs/common';

import {
  EmailVerificationsService,
} from './email-verifications.service.js';

describe(
  'EmailVerificationsService',
  () => {

    let service: EmailVerificationsService;

    let repository: any;
    let usersService: any;
    let auditService: any;

    beforeEach(() => {

      repository = {
        create: vi.fn(v => v),
        save: vi.fn(v => v),
        find: vi.fn(),
      };

      usersService = {
        markEmailVerified: vi.fn(),
      };

      auditService = {
        log: vi.fn(),
      };

      service =
        new EmailVerificationsService(
          repository,
          usersService,
          auditService,
        );
    });

    it(
      'createVerification creates token',
      async () => {

        repository.save
          .mockImplementation(
            v => v,
          );

        const result =
          await service.createVerification(
            'user-1',
          );

        expect(
          result.token,
        ).toBeDefined();

        expect(
          repository.save,
        ).toHaveBeenCalled();
      },
    );

    it(
      'findByToken returns null when missing',
      async () => {

        repository.find
          .mockResolvedValue(
            [],
          );

        const result =
          await service.findByToken(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'verify rejects invalid token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue(
          null,
        );

        await expect(
          service.verify(
            'invalid',
          ),
        ).rejects.toThrow(
          BadRequestException,
        );
      },
    );

    it(
      'verify rejects expired token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue({
          userId: 'user-1',
          expiresAt:
            new Date(
              '2020-01-01',
            ),
        } as any);

        await expect(
          service.verify(
            'expired',
          ),
        ).rejects.toThrow(
          'Verification token expired',
        );
      },
    );

    it(
      'verify marks email verified',
      async () => {

        const verification = {
          userId: 'user-1',
          expiresAt:
            new Date(
              '2099-01-01',
            ),
        };

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue(
          verification as any,
        );

        repository.save
          .mockResolvedValue(
            verification,
          );

        const result =
          await service.verify(
            'valid-token',
          );

        expect(
          usersService
            .markEmailVerified,
        ).toHaveBeenCalledWith(
          'user-1',
        );

        expect(
          auditService.log,
        ).toHaveBeenCalled();

        expect(result)
          .toEqual({
            verified: true,
          });
      },
    );
  },
);
