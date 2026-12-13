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
  EmailVerification,
} from './entities/email-verification.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

@Injectable()
export class EmailVerificationsService {

  constructor(
    @InjectRepository(
      EmailVerification,
    )
    private readonly repository:
      Repository<EmailVerification>,

    private readonly usersService:
      UsersService,

    private readonly auditService:
      AuditService,
  ) {}

  async createVerification(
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

    const verification =
      await this.repository.save(
        this.repository.create({
          userId,
          tokenHash,
          expiresAt,
        }),
      );

    return {
      token,
      verification,
    };
  }

  async findByToken(
    token: string,
  ) {

    const verifications =
      await this.repository.find({
        where: {
          verifiedAt: IsNull(),
        },
      });

    for (
      const verification
      of verifications
    ) {

      const matches =
        await bcrypt.compare(
          token,
          verification.tokenHash,
        );

      if (matches) {
        return verification;
      }
    }

    return null;
  }
  async verify(
    token: string,
  ) {

    const verification =
      await this.findByToken(
        token,
      );

    if (!verification) {
      throw new BadRequestException(
        'Invalid verification token',
      );
    }

    if (
      verification.expiresAt <=
      new Date()
    ) {
      throw new BadRequestException(
        'Verification token expired',
      );
    }

    verification.verifiedAt =
      new Date();

    await this.repository.save(
      verification,
    );

    await this.usersService
      .markEmailVerified(
        verification.userId,
      );

    await this.auditService.log({
      action:
        'EMAIL_VERIFIED',

      userId:
        verification.userId,

      resourceType:
        'User',

      resourceId:
        verification.userId,

      metadata: {
        source:
          'email-verification',
      },
    });

    return {
      verified: true,
    };
  }

}
