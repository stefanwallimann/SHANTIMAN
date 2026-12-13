import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';

import {
  RegistrationRequest,
} from './entities/registration-request.entity.js';

import {
  RegistrationStatus,
} from './enums/registration-status.enum.js';

import {
  TenantUser,
} from '../tenants/entities/tenant-user.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  EmailVerificationsService,
} from '../email-verifications/email-verifications.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

@Injectable()
export class RegistrationService {

  constructor(

    @InjectRepository(
      RegistrationRequest,
    )
    private readonly repository:
      Repository<RegistrationRequest>,

    @InjectRepository(
      TenantUser,
    )
    private readonly tenantUsersRepository:
      Repository<TenantUser>,

    private readonly usersService:
      UsersService,

    private readonly emailVerificationsService:
      EmailVerificationsService,

    private readonly auditService:
      AuditService,
  ) {}

  async createRequest(
    tenantId: string,
    email: string,
  ) {

    const existingUser =
      await this.usersService.findByEmail(
        email,
      );

    if (existingUser) {
      throw new ConflictException(
        'User already exists',
      );
    }

    const pendingRegistration =
      await this.repository.findOne({
        where: {
          email,
          status:
            RegistrationStatus.PENDING,
        },
      });

    if (pendingRegistration) {
      throw new ConflictException(
        'Registration already pending',
      );
    }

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

    const registration =
      await this.repository.save(
        this.repository.create({
          tenantId,
          email,
          tokenHash,
          status:
            RegistrationStatus.PENDING,
          expiresAt,
          acceptedTerms: false,
          acceptedPrivacyPolicy: false,
        }),
      );

    return {
      token,
      registration,
    };
  }

  async findByToken(
    token: string,
  ) {

    const requests =
      await this.repository.find({
        where: {
          status:
            RegistrationStatus.PENDING,
        },
      });

    for (
      const request
      of requests
    ) {

      const matches =
        await bcrypt.compare(
          token,
          request.tokenHash,
        );

      if (matches) {
        return request;
      }
    }

    return null;
  }

  async validateToken(
    token: string,
  ) {

    const request =
      await this.findByToken(
        token,
      );

    if (!request) {
      return {
        valid: false,
      };
    }

    if (
      request.status !==
      RegistrationStatus.PENDING
    ) {
      return {
        valid: false,
      };
    }

    if (
      request.expiresAt <=
      new Date()
    ) {
      return {
        valid: false,
      };
    }

    return {
      valid: true,
    };
  }


  async markCompleted(
    id: string,
  ) {

    const request =
      await this.repository.findOne({
        where: { id },
      });

    if (!request) {
      return null;
    }

    request.status =
      RegistrationStatus.COMPLETED;

    request.completedAt =
      new Date();

    return this.repository.save(
      request,
    );
  }

  async completeRegistration(
    token: string,
    firstName: string,
    lastName: string,
    password: string,
  ) {

    const request =
      await this.findByToken(
        token,
      );

    if (!request) {
      throw new BadRequestException(
        'Invalid registration token',
      );
    }

    const existingUser =
      await this.usersService.findByEmail(
        request.email,
      );

    if (existingUser) {
      throw new ConflictException(
        'User already exists',
      );
    }

    const user =
      await this.usersService.create({
        email: request.email,
        firstName,
        lastName,
        password,
      });

    await this.tenantUsersRepository.save({
      tenantId: request.tenantId,
      userId: user.id,
    });

    const verification =
      await this
        .emailVerificationsService
        .createVerification(
          user.id,
        );

    await this.markCompleted(
      request.id,
    );

    await this.auditService.log({
      action:
        'USER_REGISTERED',

      tenantId:
        request.tenantId,

      userId:
        user.id,

      resourceType:
        'User',

      resourceId:
        user.id,

      metadata: {
        email:
          request.email,
      },
    });

    return {
      success: true,
      userId: user.id,
      verificationToken:
        verification.token,
    };
  }
}
