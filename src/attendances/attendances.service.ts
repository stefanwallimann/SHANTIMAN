import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
  MoreThanOrEqual,
} from 'typeorm';

import {
  Attendance,
} from './entities/attendance.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  Course,
} from '../courses/entities/course.entity.js';

import {
  CourseSession,
} from '../course-sessions/entities/course-session.entity.js';

import {
  User,
} from '../users/entities/user.entity.js';

import {
  MembershipStatus,
} from '../memberships/enums/membership-status.enum.js';

import {
  MembershipProductType,
} from '../memberships/enums/membership-product-type.enum.js';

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

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly productsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly transactionsRepository:
      Repository<MembershipTransaction>,

    @InjectRepository(
      Course,
    )
    private readonly coursesRepository:
      Repository<Course>,

    @InjectRepository(
      CourseSession,
    )
    private readonly sessionsRepository:
      Repository<CourseSession>,

    @InjectRepository(
      User,
    )
    private readonly usersRepository:
      Repository<User>,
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



  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.attendancesRepository.find({
      where: {
        tenantId,
        userId,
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
      AttendanceStatus.COMPLETED
    ) {
      throw new ConflictException(
        'Attendance already completed',
      );
    }

    if (
      attendance.status !==
      AttendanceStatus.CHECKED_IN
    ) {
      throw new BadRequestException(
        'Attendance must be checked in first',
      );
    }

    if (!attendance.membershipId) {
      throw new BadRequestException(
        'Membership required',
      );
    }

    const membership =
      await this.membershipsRepository.findOne({
        where: {
          id: attendance.membershipId,
          tenantId,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Membership not found',
      );
    }

    if (
      membership.status !==
      MembershipStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Membership not active',
      );
    }

    if (
      membership.expiresAt &&
      membership.expiresAt < new Date()
    ) {
      throw new BadRequestException(
        'Membership expired',
      );
    }

    const product =
      await this.productsRepository.findOne({
        where: {
          id:
            membership.membershipProductId,
          tenantId,
        },
      });

    if (!product) {
      throw new NotFoundException(
        'Membership product not found',
      );
    }

    if (
      product.type ===
      MembershipProductType.FLEX_MEMBERSHIP
    ) {
      const usage =
        await this.getUsageCount(
          membership.id,
          tenantId,
          this.getUsagePeriodStart(
            product.usagePeriod ??
            'MONTH',
          ),
        );

      if (
        usage >=
        (product.usageLimit ?? 0)
      ) {
        throw new BadRequestException(
          'Usage limit reached',
        );
      }
    }

    if (
      product.type ===
      MembershipProductType.CREDIT_PACK
    ) {
      if (
        !membership.remainingCredits ||
        membership.remainingCredits <= 0
      ) {
        throw new BadRequestException(
          'No credits remaining',
        );
      }

      membership.remainingCredits -= 1;

      await this.membershipsRepository.save(
        membership,
      );

      await this.transactionsRepository.save(
        this.transactionsRepository.create({
          tenantId,

          membershipId:
            membership.id,

          attendanceId:
            attendance.id,

          creditsChange: -1,

          description:
            'Attendance completed',
        }),
      );
    }

    attendance.status =
      AttendanceStatus.COMPLETED;

    attendance.completedAt =
      new Date();

    return this.attendancesRepository.save(
      attendance,
    );
  }


  getCurrentMonthStart() {
    const now = new Date();

    return new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    );
  }

  getUsagePeriodStart(
    period: string,
  ): Date {
    const now =
      new Date();

    switch (period) {

      case 'DAY':
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        );

      case 'WEEK': {
        const day =
          now.getDay();

        const diff =
          day === 0
          ? 6
          : day - 1;

        const monday =
          new Date(now);

        monday.setDate(
          now.getDate() - diff,
        );

        monday.setHours(
          0,0,0,0,
        );

        return monday;
      }

      case 'YEAR':
        return new Date(
          now.getFullYear(),
          0,
          1,
        );

      case 'MONTH':
      default:
        return new Date(
          now.getFullYear(),
          now.getMonth(),
          1,
        );
    }
  }


  async getUsageCount(
    membershipId: string,
    tenantId: string,
    fromDate: Date,
  ) {
    return this.attendancesRepository.count({
      where: {
        tenantId,
        membershipId,
        status: AttendanceStatus.COMPLETED,
        completedAt:
          MoreThanOrEqual(
            fromDate,
          ),
      },
    });
  }



  async getPopularCourses(
    tenantId: string,
  ) {

    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'course_sessions',
        's',
        's.id = a.session_id',
      )

      .innerJoin(
        'courses',
        'c',
        'c.id = s.course_id',
      )

      .select(
        'c.id',
        'courseId',
      )

      .addSelect(
        'c.title',
        'title',
      )

      .addSelect(
        'COUNT(*)',
        'attendances',
      )

      .where(
        'a.tenant_id = :tenantId',
        { tenantId },
      )

      .groupBy(
        'c.id',
      )

      .addGroupBy(
        'c.title',
      )

      .orderBy(
        'attendances',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }




  async getOccupancyStats(
    tenantId: string,
  ) {
    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'course_sessions',
        's',
        's.id = a.session_id',
      )

      .innerJoin(
        'courses',
        'c',
        'c.id = s.course_id',
      )

      .select(
        'c.title',
        'courseTitle',
      )

      .addSelect(
        'COUNT(a.id)',
        'attendees',
      )

      .addSelect(
        'AVG(s.max_participants)',
        'capacity',
      )

      .addSelect(
        'ROUND((COUNT(a.id)::numeric / NULLIF(AVG(s.max_participants),0)::numeric) * 100, 2)',
        'occupancyPercent',
      )

      .where(
        'a.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .andWhere(
        'a.status = :status',
        {
          status: "COMPLETED",
        },
      )

      .groupBy(
        'c.title',
      )

      .orderBy(
        'attendees',
        'DESC',
      )

      .getRawMany();
  }




  
async getTopMembers(
    tenantId: string,
    period: string = 'month',
  ) {

    const start =
      this.getUsagePeriodStart(
        period.toUpperCase(),
      );

    const query =
      this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'users',
        'u',
        'u.id = a.user_id',
      )

      .select(
        'u.id',
        'userId',
      )

      .addSelect(
        "CONCAT(u.first_name, ' ', u.last_name)",
        'name',
      )

      .addSelect(
        'COUNT(*)',
        'attendances',
      )

      .where(
        'a.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .andWhere(
        'a.status = :status',
        {
          status: 'COMPLETED',
        },
      );

    if (
      period !== 'all'
    ) {
      query.andWhere(
        'a.completed_at >= :start',
        {
          start,
        },
      );
    }

    return query
      .groupBy('u.id')
      .addGroupBy('u.first_name')
      .addGroupBy('u.last_name')
      .orderBy(
        'attendances',
        'DESC',
      )
      .limit(10)
      .getRawMany();
  }





  async getCreditConsumption(
    tenantId: string,
  ) {

    const today =
      new Date();

    const dayStart =
      new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

    const monthStart =
      new Date(
        today.getFullYear(),
        today.getMonth(),
        1,
      );

    const yearStart =
      new Date(
        today.getFullYear(),
        0,
        1,
      );

    const countSince =
      async (start: Date) =>
        this.transactionsRepository.count({
          where: {
            tenantId,
            createdAt:
              MoreThanOrEqual(
                start,
              ),
          },
        });

    return {
      today:
        await countSince(
          dayStart,
        ),
      month:
        await countSince(
          monthStart,
        ),
      year:
        await countSince(
          yearStart,
        ),
    };
  }




  async getTopCreditConsumers(
    tenantId: string,
  ) {

    return this.transactionsRepository
      .createQueryBuilder('t')

      .innerJoin(
        'memberships',
        'm',
        'm.id = t.membership_id',
      )

      .innerJoin(
        'users',
        'u',
        'u.id = m.user_id',
      )

      .select(
        "CONCAT(u.first_name, ' ', u.last_name)",
        'name',
      )

      .addSelect(
        'SUM(ABS(t.credits_change))',
        'creditsUsed',
      )

      .where(
        't.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .groupBy('u.id')
      .addGroupBy('u.first_name')
      .addGroupBy('u.last_name')

      .orderBy(
        'creditsUsed',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }




  async getMembershipProductStats(
    tenantId: string,
  ) {

    return this.membershipsRepository
      .createQueryBuilder('m')

      .innerJoin(
        'membership_products',
        'p',
        'p.id = m.membership_product_id',
      )

      .select(
        'p.name',
        'product',
      )

      .addSelect(
        'COUNT(*)',
        'activeMemberships',
      )

      .where(
        'm.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .groupBy(
        'p.name',
      )

      .orderBy(
        'activeMemberships',
        'DESC',
      )

      .getRawMany();
  }




  async noShow(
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

    attendance.status =
      AttendanceStatus.NO_SHOW;

    return this.attendancesRepository.save(
      attendance,
    );
  }




  async getNoShowStats(
    tenantId: string,
  ) {

    const total =
      await this.attendancesRepository.count({
        where: {
          tenantId,
        },
      });

    const noShows =
      await this.attendancesRepository.count({
        where: {
          tenantId,
          status:
            AttendanceStatus.NO_SHOW,
        },
      });

    return {
      totalAttendances:
        total,

      noShows,

      noShowRate:
        total === 0
        ? 0
        : Number(
            (
              noShows /
              total *
              100
            ).toFixed(2),
          ),
    };
  }




  async getTopNoShowMembers(
    tenantId: string,
  ) {

    return this.attendancesRepository
      .createQueryBuilder('a')

      .innerJoin(
        'users',
        'u',
        'u.id = a.user_id',
      )

      .select(
        "CONCAT(u.first_name, ' ', u.last_name)",
        'name',
      )

      .addSelect(
        'COUNT(*)',
        'noShows',
      )

      .where(
        'a.tenant_id = :tenantId',
        {
          tenantId,
        },
      )

      .andWhere(
        'a.status = :status',
        {
          status: 'NO_SHOW',
        },
      )

      .groupBy(
        'u.id',
      )

      .addGroupBy(
        'u.first_name',
      )

      .addGroupBy(
        'u.last_name',
      )

      .orderBy(
        'noShows',
        'DESC',
      )

      .limit(10)

      .getRawMany();
  }


}
