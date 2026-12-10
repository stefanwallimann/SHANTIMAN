import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { UsersService }
  from './users.service.js';

import { User }
  from './entities/user.entity.js';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module =
      await Test.createTestingModule({
        providers: [
          UsersService,

          {
            provide:
              getRepositoryToken(
                User,
              ),
            useValue: {},
          },
        ],
      }).compile();

    service =
      module.get(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
