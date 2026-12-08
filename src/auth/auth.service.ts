import { Injectable } from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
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

    return {
      success: true,
      userId: user.id,
      email: user.email,
    };
  }
}
