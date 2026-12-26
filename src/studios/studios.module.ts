import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { CoursesModule } from '../courses/courses.module.js';
import { StudiosController } from './studios.controller.js';
import { StudiosService } from './studios.service.js';

@Module({
  imports: [AuthModule, CoursesModule],
  controllers: [StudiosController],
  providers: [StudiosService],
})
export class StudiosModule {}
