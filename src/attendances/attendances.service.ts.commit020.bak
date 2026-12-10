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

  async checkIn(
    attendanceId: string,
    tenantId: string,
  ) {
    const attendance =
      await this.attendancesRepository.findOne({
        where: {
          id: attendanceId,
          tenantId,
        },
      });

    if (!attendance) {
      throw new NotFoundException(
        'Attendance not found',
      );
    }

    if (
      attendance.status ===
      AttendanceStatus.CHECKED_IN
    ) {
      throw new ConflictException(
        'Already checked in',
      );
    }

    attendance.status =
      AttendanceStatus.CHECKED_IN;

    attendance.checkedInAt =
      new Date();

    return this.attendancesRepository.save(
      attendance,
    );
  }

  async complete(
    attendanceId: string,
    tenantId: string,
  ) {
    throw new Error(
      'Not implemented yet',
    );
  }

}
