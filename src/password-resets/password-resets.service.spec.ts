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
  PasswordResetsService,
} from './password-resets.service.js';

describe(
  'PasswordResetsService',
  () => {

    let service: PasswordResetsService;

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
        findByEmail: vi.fn(),
        updatePassword: vi.fn(),
      };

      auditService = {
        log: vi.fn(),
      };

      service =
        new PasswordResetsService(
          repository,
          usersService,
          auditService,
        );
    });

    it(
      'createReset returns null when user missing',
      async () => {

        usersService.findByEmail
          .mockResolvedValue(
            null,
          );

        const result =
          await service.createReset(
            'missing@test.ch',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'createReset creates token',
      async () => {

        usersService.findByEmail
          .mockResolvedValue({
            id: 'user-1',
          });

        repository.save
          .mockImplementation(
            v => v,
          );

        const result =
          await service.createReset(
            'test@test.ch',
          );

        expect(
          result?.token,
        ).toBeDefined();

        expect(
          repository.save,
        ).toHaveBeenCalled();
      },
    );

    it(
      'findByToken returns null when no matches',
      async () => {

        repository.find
          .mockResolvedValue([]);

        const result =
          await service.findByToken(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'resetPassword rejects invalid token',
      async () => {

        vi.spyOn(
          service,
          'findByToken',
        ).mockResolvedValue(
          null,
        );

        await expect(
          service.resetPassword(
            'invalid',
            'secret',
          ),
        ).rejects.toThrow(
          BadRequestException,
        );
      },
    );

    it(
      'resetPassword rejects expired token',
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
          service.resetPassword(
            'expired',
            'secret',
          ),
        ).rejects.toThrow(
          'Reset token expired',
        );
      },
    );

    it(
      'resetPassword updates password',
      async () => {

        const reset = {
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
          reset as any,
        );

        repository.save
          .mockResolvedValue(
            reset,
          );

        const result =
          await service.resetPassword(
            'valid-token',
            'new-secret',
          );

        expect(
          usersService
            .updatePassword,
        ).toHaveBeenCalledWith(
          'user-1',
          'new-secret',
        );

        expect(
          auditService.log,
        ).toHaveBeenCalled();

        expect(
          reset.usedAt,
        ).toBeDefined();

        expect(result)
          .toEqual({
            success: true,
          });
      },
    );
  },
);
