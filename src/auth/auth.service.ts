import { Injectable } from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { JwtService } from '@nestjs/jwt';

import { InjectRepository }
  from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { UsersService }
  from '../users/users.service.js';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService:
      UsersService,

    private readonly jwtService:
      JwtService,

    @InjectRepository(TenantUser)
    private readonly tenantUsersRepository:
      Repository<TenantUser>,
  ) {}

  async login(
    email: string,
    password: string,
  ) {
    const user =
      await this.usersService.findByEmail(
        email,
      );

    if (!user) {
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const validPassword =
      await bcrypt.compare(
        password,
        user.passwordHash,
      );

    if (!validPassword) {
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const tenantMembership =
      await this.tenantUsersRepository.findOne({
        where: {
          userId: user.id,
        },
      });

    const permissions =
      user.roles.flatMap(
        role =>
          role.permissions?.map(
            permission => permission.name,
          ) ?? [],
      );

    const payload = {
      sub: user.id,

      email: user.email,

      tenantId:
        tenantMembership?.tenantId ?? null,

      roles: user.roles.map(
        role => role.name,
      ),

      permissions: [
        ...new Set(permissions),
      ],
    };

    const accessToken =
      await this.jwtService.signAsync(
        payload,
      );

    return {
      accessToken,
    };
  }
}
