#!/bin/bash

mkdir -p src/attendances/entities
mkdir -p src/attendances/dto
mkdir -p src/attendances/enums

#
# MIGRATION
#

cat > database/migrations/016_attendances.sql <<'EOT'
BEGIN;

CREATE TABLE attendances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    tenant_id UUID NOT NULL
        REFERENCES tenants(id)
        ON DELETE CASCADE,

    booking_id UUID NOT NULL
        REFERENCES bookings(id)
        ON DELETE CASCADE,

    session_id UUID NOT NULL,

    user_id UUID NOT NULL,

    membership_id UUID,

    status VARCHAR(50) NOT NULL,

    checked_in_at TIMESTAMP,

    completed_at TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attendances_tenant
ON attendances(tenant_id);

CREATE INDEX idx_attendances_booking
ON attendances(booking_id);

CREATE INDEX idx_attendances_user
ON attendances(user_id);

COMMIT;
EOT

#
# ENUM
#

cat > src/attendances/enums/attendance-status.enum.ts <<'EOT'
export enum AttendanceStatus {
  BOOKED = 'BOOKED',

  CHECKED_IN = 'CHECKED_IN',

  COMPLETED = 'COMPLETED',

  NO_SHOW = 'NO_SHOW',

  CANCELLED = 'CANCELLED',
}
EOT

#
# ENTITY
#

cat > src/attendances/entities/attendance.entity.ts <<'EOT'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('attendances')
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'booking_id',
    type: 'uuid',
  })
  bookingId!: string;

  @Column({
    name: 'session_id',
    type: 'uuid',
  })
  sessionId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'membership_id',
    type: 'uuid',
    nullable: true,
  })
  membershipId?: string;

  @Column()
  status!: string;

  @Column({
    name: 'checked_in_at',
    type: 'timestamp',
    nullable: true,
  })
  checkedInAt?: Date;

  @Column({
    name: 'completed_at',
    type: 'timestamp',
    nullable: true,
  })
  completedAt?: Date;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
EOT

#
# DTO
#

cat > src/attendances/dto/create-attendance.dto.ts <<'EOT'
import {
  IsUUID,
  IsOptional,
} from 'class-validator';

export class CreateAttendanceDto {
  @IsUUID()
  bookingId!: string;

  @IsOptional()
  @IsUUID()
  membershipId?: string;
}
EOT

#
# SERVICE
#

cat > src/attendances/attendances.service.ts <<'EOT'
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  Attendance,
} from './entities/attendance.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  AttendanceStatus,
} from './enums/attendance-status.enum.js';

import {
  CreateAttendanceDto,
} from './dto/create-attendance.dto.js';

@Injectable()
export class AttendancesService {
  constructor(
    @InjectRepository(
      Attendance,
    )
    private readonly attendancesRepository:
      Repository<Attendance>,

    @InjectRepository(
      Booking,
    )
    private readonly bookingsRepository:
      Repository<Booking>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.attendancesRepository.find({
      where: {
        tenantId,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async create(
    dto: CreateAttendanceDto,
    tenantId: string,
  ) {
    const booking =
      await this.bookingsRepository.findOne({
        where: {
          id: dto.bookingId,
          tenantId,
        },
      });

    if (!booking) {
      throw new NotFoundException(
        'Booking not found',
      );
    }

    const existing =
      await this.attendancesRepository.findOne({
        where: {
          bookingId:
            booking.id,
          tenantId,
        },
      });

    if (existing) {
      throw new ConflictException(
        'Attendance already exists',
      );
    }

    const attendance =
      this.attendancesRepository.create({
        tenantId,

        bookingId:
          booking.id,

        sessionId:
          booking.sessionId,

        userId:
          booking.userId,

        membershipId:
          dto.membershipId,

        status:
          AttendanceStatus.BOOKED,
      });

    return this.attendancesRepository.save(
      attendance,
    );
  }
}
EOT

#
# CONTROLLER
#

cat > src/attendances/attendances.controller.ts <<'EOT'
import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  AttendancesService,
} from './attendances.service.js';

import {
  CreateAttendanceDto,
} from './dto/create-attendance.dto.js';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

import {
  TenantId,
} from '../auth/decorators/tenant-id.decorator.js';

@Controller('attendances')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class AttendancesController {
  constructor(
    private readonly service:
      AttendancesService,
  ) {}

  @Permissions('bookings.read')
  @Get()
  async findAll(
    @TenantId()
    tenantId: string,
  ) {
    return this.service.findByTenant(
      tenantId,
    );
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    dto: CreateAttendanceDto,

    @TenantId()
    tenantId: string,
  ) {
    return this.service.create(
      dto,
      tenantId,
    );
  }
}
EOT

#
# MODULE
#

cat > src/attendances/attendances.module.ts <<'EOT'
import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Attendance,
} from './entities/attendance.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  AttendancesController,
} from './attendances.controller.js';

import {
  AttendancesService,
} from './attendances.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      Booking,
    ]),
  ],

  controllers: [
    AttendancesController,
  ],

  providers: [
    AttendancesService,
  ],

  exports: [
    AttendancesService,
  ],
})
export class AttendancesModule {}
EOT

echo ""
echo "================================="
echo "Attendance Foundation Created"
echo "================================="
echo ""
echo "NEXT:"
echo "1. Run migration 016"
echo "2. Register Attendance entity"
echo "3. Register AttendancesModule"
echo ""
