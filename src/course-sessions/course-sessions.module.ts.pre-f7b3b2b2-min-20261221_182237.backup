import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  CourseSession,
} from './entities/course-session.entity.js';

import {
  CourseSessionsController,
} from './course-sessions.controller.js';

import {
  CourseSessionsService,
} from './course-sessions.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CourseSession,
    ]),
  ],

  controllers: [
    CourseSessionsController,
  ],

  providers: [
    CourseSessionsService,
  ],

  exports: [
    CourseSessionsService,
  ],
})
export class CourseSessionsModule {}
