import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Course }
  from './entities/course.entity.js';

import { CreateCourseDto }
  from './dto/create-course.dto.js';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly coursesRepository:
      Repository<Course>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.coursesRepository.find({
      where: {
        tenantId,
      },
      order: {
        title: 'ASC',
      },
    });
  }

  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.coursesRepository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }

  async create(
    createCourseDto: CreateCourseDto,
    tenantId: string,
  ) {
    const course =
      this.coursesRepository.create({
        ...createCourseDto,
        tenantId,
      });

    return this.coursesRepository.save(
      course,
    );
  }
}
