#!/bin/bash

set -e

cat > src/registration/registration.service.ts <<'SERVICE'
import {
  Injectable,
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

@Injectable()
export class RegistrationService {

  constructor(
    @InjectRepository(
      RegistrationRequest,
    )
    private readonly repository:
      Repository<RegistrationRequest>,
  ) {}

  async createRequest(
    tenantId: string,
    email: string,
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
}
SERVICE

echo "✅ Registration service logic added"

