import { ConflictException, Injectable } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

import { AuditService } from '../audit/audit.service.js';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class RegistrationService {
  constructor(
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates an account without a studio. The email address is not confirmed
   * yet, so nothing may be granted because of the address alone.
   */
  async register(dto: RegisterDto): Promise<{ success: true }> {
    if (await this.usersService.findByEmail(dto.email)) {
      throw this.alreadyRegistered();
    }

    let userId: string;
    try {
      ({ id: userId } = await this.usersService.create(dto));
    } catch (error) {
      // Registered at the same moment, or the address of a deleted account.
      if (
        error instanceof QueryFailedError
        && (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw this.alreadyRegistered();
      }
      throw error;
    }

    await this.auditService.log({
      action: 'USER_REGISTERED',
      userId,
      resourceType: 'User',
      resourceId: userId,
    });

    return { success: true };
  }

  private alreadyRegistered() {
    return new ConflictException('Email already registered');
  }
}
