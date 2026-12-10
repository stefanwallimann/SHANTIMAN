import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { AuthService } from './auth.service.js';

import { UsersService }
  from '../users/users.service.js';

import { JwtService }
  from '@nestjs/jwt';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module =
      await Test.createTestingModule({
        providers: [
          AuthService,

          {
            provide: UsersService,
            useValue: {},
          },

          {
            provide: JwtService,
            useValue: {},
          },

          {
            provide:
              getRepositoryToken(
                TenantUser,
              ),
            useValue: {},
          },
        ],
      }).compile();

    service =
      module.get(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
