import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Course } from './entities/course.entity.js';
import { CreateCourseDto } from './dto/create-course.dto.js';

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly coursesRepository: Repository<Course>,
  ) {}

  async findAll() {
    return this.coursesRepository.find();
  }

  async findOne(id: string) {
    return this.coursesRepository.findOne({
      where: { id },
    });
  }

  async create(
    createCourseDto: CreateCourseDto,
  ) {
    const course =
      this.coursesRepository.create(
        createCourseDto,
      );

    return this.coursesRepository.save(
      course,
    );
  }
}
