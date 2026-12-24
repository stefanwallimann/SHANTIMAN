import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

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
    const session =
      this.sessionsRepository.create({
        ...dto,
        tenantId,
      });

    return this.sessionsRepository.save(
      session,
    );
  }
}
