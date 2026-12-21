import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';
import { Course } from '../courses/entities/course.entity.js';
import { TenantStaff } from '../tenants/entities/tenant-staff.entity.js';
import { TenantLocation } from '../tenants/entities/tenant-location.entity.js';

import { CourseSession }
  from './entities/course-session.entity.js';

import { CreateCourseSessionDto }
  from './dto/create-course-session.dto.js';

@Injectable()
export class CourseSessionsService {
  constructor(
    @InjectRepository(CourseSession)
    private readonly sessionsRepository:
      Repository<CourseSession>,
    @InjectRepository(Course)
    private readonly coursesRepository: Repository<Course>,
    @InjectRepository(TenantStaff)
    private readonly staffRepository: Repository<TenantStaff>,
    @InjectRepository(TenantLocation)
    private readonly locationsRepository: Repository<TenantLocation>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.sessionsRepository.find({
      where: {
        tenantId,
      },
      order: {
        startAt: 'ASC',
      },
    });
  }

  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.sessionsRepository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }

  async create(
    dto: CreateCourseSessionDto,
    tenantId: string,
  ) {
    const course = await this.coursesRepository.findOne({
      where: { id: dto.courseId, tenantId },
    });
    if (!course) throw new NotFoundException('Course not found');

    const staff = await this.staffRepository.findOne({
      where: { id: dto.staffId, tenantId, isActive: true },
    });
    if (!staff) throw new BadRequestException('Invalid staff');

    const location = await this.locationsRepository.findOne({
      where: { id: dto.locationId, tenantId, isActive: true },
    });
    if (!location) throw new BadRequestException('Invalid location');

    // Fixed-width local timestamps compare chronologically without conversion.
    if (dto.endAt <= dto.startAt) {
      throw new BadRequestException('Invalid session time range');
    }

    const session = this.sessionsRepository.create({
      tenantId,
      courseId: course.id,
      createdByUserId: course.createdByUserId ?? null,
      staffId: staff.id,
      locationId: location.id,
      startAt: dto.startAt as unknown as Date,
      endAt: dto.endAt as unknown as Date,
      maxParticipants: dto.maxParticipants,
      notes: dto.notes,
    });

    return this.sessionsRepository.save(
      session,
    );
  }
}
