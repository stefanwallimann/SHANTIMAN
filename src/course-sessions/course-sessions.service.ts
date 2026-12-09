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

  async findAll() {
    return this.sessionsRepository.find({
      order: {
        startAt: 'ASC',
      },
    });
  }

  async findOne(id: string) {
    return this.sessionsRepository.findOne({
      where: {
        id,
      },
    });
  }

  async create(
    createCourseSessionDto:
      CreateCourseSessionDto,
  ) {
    const session =
      this.sessionsRepository.create(
        createCourseSessionDto,
      );

    return this.sessionsRepository.save(
      session,
    );
  }
}
