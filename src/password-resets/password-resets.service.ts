import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
  IsNull,
} from 'typeorm';

import * as bcrypt from 'bcrypt';

import {
  randomUUID,
} from 'crypto';

import {
  PasswordReset,
} from './entities/password-reset.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

@Injectable()
export class PasswordResetsService {

  constructor(
    @InjectRepository(
      PasswordReset,
    )
    private readonly repository:
      Repository<PasswordReset>,

    private readonly usersService:
      UsersService,
  ) {}

  async createReset(
    userId: string,
  ) {

    const token =
      randomUUID();

    const tokenHash =
      await bcrypt.hash(
        token,
        12,
      );

    const expiresAt =
      new Date();

    expiresAt.setHours(
      expiresAt.getHours() + 24,
    );

    const reset =
      await this.repository.save(
        this.repository.create({
          userId,
          tokenHash,
          expiresAt,
        }),
      );

    return {
      token,
      reset,
    };
  }

  async findByToken(
    token: string,
  ) {

    const resets =
      await this.repository.find({
        where: {
          usedAt: IsNull(),
        },
      });

    for (
      const reset
      of resets
    ) {

      const matches =
        await bcrypt.compare(
          token,
          reset.tokenHash,
        );

      if (matches) {
        return reset;
      }
    }

    return null;
  }

  async resetPassword(
    token: string,
    password: string,
  ) {

    const reset =
      await this.findByToken(
        token,
      );

    if (!reset) {
      throw new BadRequestException(
        'Invalid reset token',
      );
    }

    if (
      reset.expiresAt <=
      new Date()
    ) {
      throw new BadRequestException(
        'Reset token expired',
      );
    }

    await this.usersService
      .updatePassword(
        reset.userId,
        password,
      );

    reset.usedAt =
      new Date();

    await this.repository.save(
      reset,
    );

    return {
      success: true,
    };
  }
}
