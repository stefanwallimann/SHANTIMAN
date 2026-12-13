import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  AuditLog,
} from './entities/audit-log.entity.js';

export interface CreateAuditLogDto {

  tenantId?: string;

  userId?: string;

  action: string;

  resourceType?: string;

  resourceId?: string;

  metadata?: Record<
    string,
    unknown
  >;
}

@Injectable()
export class AuditService {

  constructor(
    @InjectRepository(
      AuditLog,
    )
    private readonly repository:
      Repository<AuditLog>,
  ) {}

  async log(
    dto: CreateAuditLogDto,
  ) {

    return this.repository.save(
      this.repository.create({
        tenantId:
          dto.tenantId,

        userId:
          dto.userId,

        action:
          dto.action,

        resourceType:
          dto.resourceType,

        resourceId:
          dto.resourceId,

        metadata:
          dto.metadata,
      }),
    );
  }
}
