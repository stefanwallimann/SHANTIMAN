import { Test } from '@nestjs/testing';
import { vi } from 'vitest';

import { UsersController }
  from './users.controller.js';

import { UsersService }
  from './users.service.js';

describe('UsersController', () => {
  let controller: UsersController;

  let usersService: any;

  beforeEach(async () => {
    usersService = {
      findProfile: vi.fn(),
      findAll: vi.fn(),
    };

    const module =
      await Test.createTestingModule({
        controllers: [
          UsersController,
        ],

        providers: [
          {
            provide: UsersService,
            useValue: usersService,
          },
        ],
      }).compile();

    controller =
      module.get(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('lists users for the tenant of the session', async () => {
    await controller.findAll('tenant-1');
    expect(usersService.findAll).toHaveBeenCalledWith('tenant-1');
  });

  it(
    'should return current user',
    async () => {

      usersService.findProfile
        .mockResolvedValue({
          id: 'user-1',
          email: 'user@test.ch',
        });

      const result =
        await controller.me({
          user: {
            userId: 'user-1',
          },
        });

      expect(
        usersService.findProfile,
      ).toHaveBeenCalledWith(
        'user-1',
      );

      expect(
        result.id,
      ).toBe('user-1');
    },
  );
});
