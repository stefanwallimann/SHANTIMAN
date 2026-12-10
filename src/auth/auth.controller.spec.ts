import { Test } from '@nestjs/testing';

import { AuthController }
  from './auth.controller.js';

import { AuthService }
  from './auth.service.js';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module =
      await Test.createTestingModule({
        controllers: [
          AuthController,
        ],

        providers: [
          {
            provide: AuthService,
            useValue: {},
          },
        ],
      }).compile();

    controller =
      module.get(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
