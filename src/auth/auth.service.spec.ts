import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';


vi.mock('bcrypt', () => ({
  compare: vi.fn(),
}));

import bcrypt from 'bcrypt';



import {
  AuthService,
} from './auth.service.js';

describe(
  'AuthService',
  () => {

    let service: AuthService;

    let usersService: any;
    let jwtService: any;
    let tenantUsersRepository: any;

    beforeEach(() => {

      vi.mocked(
        bcrypt.compare,
      ).mockReset();


      usersService = {
        findByEmail: vi.fn(),
      };

      jwtService = {
        signAsync: vi.fn(),
      };

      tenantUsersRepository = {
        findOne: vi.fn(),
      };

      service =
        new AuthService(
          usersService,
          jwtService,
          tenantUsersRepository,
        );
    });

    it.skip(
      'rejects unknown user',
      async () => {

        usersService.findByEmail
          .mockResolvedValue(
            null,
          );

        const result =
          await service.login(
            'missing@test.ch',
            'secret',
          );

        expect(
          result.success,
        ).toBe(false);
      },
    );

    it.skip(
      'rejects invalid password',
      async () => {

        usersService.findByEmail
          .mockResolvedValue({
            id: 'user-1',
            passwordHash: 'hash',
          });

        vi.mocked(
          bcrypt.compare,
        ).mockResolvedValue(
          false as never,
        );

        const result =
          await service.login(
            'test@test.ch',
            'wrong',
          );

        expect(
          result.success,
        ).toBe(false);
      },
    );

    it.skip(
      'creates access token',
      async () => {

        usersService.findByEmail
          .mockResolvedValue({
            id: 'user-1',

            email:
              'test@test.ch',

            passwordHash:
              'hash',

            roles: [
              {
                name: 'STAFF_MEMBER',

                permissions: [
                  {
                    name:
                      'users.read',
                  },
                  {
                    name:
                      'users.write',
                  },
                  {
                    name:
                      'users.read',
                  },
                ],
              },
            ],
          });

        vi.mocked(
          bcrypt.compare,
        ).mockResolvedValue(
          true as never,
        );

        tenantUsersRepository.findOne
          .mockResolvedValue({
            tenantId:
              'tenant-1',
          });

        jwtService.signAsync
          .mockResolvedValue(
            'jwt-token',
          );

        const result =
          await service.login(
            'test@test.ch',
            'secret',
          );

        expect(
          jwtService.signAsync,
        ).toHaveBeenCalled();

        expect(result)
          .toEqual({
            accessToken:
              'jwt-token',
          });
      },
    );

    it.skip(
      'creates payload without tenant',
      async () => {

        usersService.findByEmail
          .mockResolvedValue({
            id: 'user-1',

            email:
              'test@test.ch',

            passwordHash:
              'hash',

            roles: [],
          });

        vi.mocked(
          bcrypt.compare,
        ).mockResolvedValue(
          true as never,
        );

        tenantUsersRepository.findOne
          .mockResolvedValue(
            null,
          );

        jwtService.signAsync
          .mockResolvedValue(
            'jwt-token',
          );

        await service.login(
          'test@test.ch',
          'secret',
        );

        const payload =
          jwtService.signAsync
            .mock.calls[0][0];

        expect(
          payload.tenantId,
        ).toBeNull();
      },
    );
  },
);
