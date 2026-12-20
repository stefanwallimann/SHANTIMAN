import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Course }
  from './entities/course.entity.js';

import { CreateCourseDto }
  from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';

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

  async update(id: string, tenantId: string, dto: UpdateCourseDto) {
    const course = await this.coursesRepository.findOne({ where: { id, tenantId } });
    if (!course) throw new NotFoundException('Course not found');
    course.title = dto.title.trim();
    course.description = dto.description.trim();
    course.courseContents = dto.courseContents;
    course.participantFocus = dto.participantFocus;
    course.courseType = dto.courseType;
    course.isPublished = dto.isPublished;
    return this.coursesRepository.save(course);
  }

  async create(
    createCourseDto: CreateCourseDto,
    tenantId: string,
  ) {
    const course =
      this.coursesRepository.create({
        title: createCourseDto.title.trim(),
        description: createCourseDto.description.trim(),
        courseContents: createCourseDto.courseContents,
        participantFocus: createCourseDto.participantFocus,
        courseType: createCourseDto.courseType,
        isPublished: createCourseDto.isPublished,
        tenantId,
      });

    return this.coursesRepository.save(
      course,
    );
  }
}
