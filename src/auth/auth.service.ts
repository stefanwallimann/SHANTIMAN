import { Injectable } from '@nestjs/common';

import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(
      email,
    );

    if (!user) {
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const validPassword = await bcrypt.compare(
      password,
      user.passwordHash,
    );

    if (!validPassword) {
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const permissions = user.roles.flatMap(
  role =>
    role.permissions?.map(
      permission => permission.name,
    ) ?? [],
);

const payload = {
  sub: user.id,
  email: user.email,
  roles: user.roles.map(
    role => role.name,
  ),
  permissions: [...new Set(permissions)],
};

    const accessToken =
      await this.jwtService.signAsync(payload);

    return {
      accessToken,
    };
  }
}

