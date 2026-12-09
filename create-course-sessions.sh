mkdir -p src/course-sessions/entities
mkdir -p src/course-sessions/dto

cat > src/course-sessions/entities/course-session.entity.ts <<'EOF'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('course_sessions')
export class CourseSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'course_id',
    type: 'uuid',
  })
  courseId!: string;

  @Column({
    name: 'location_id',
    type: 'uuid',
  })
  locationId!: string;

  @Column({
    name: 'staff_id',
    type: 'uuid',
  })
  staffId!: string;

  @Column({
    name: 'start_at',
    type: 'timestamp',
  })
  startAt!: Date;

  @Column({
    name: 'end_at',
    type: 'timestamp',
  })
  endAt!: Date;

  @Column({
    name: 'max_participants',
  })
  maxParticipants!: number;

  @Column({
    name: 'status',
    default: 'SCHEDULED',
  })
  status!: string;

  @Column({
    name: 'notes',
    type: 'text',
    nullable: true,
  })
  notes?: string;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
EOF

cat > src/course-sessions/dto/create-course-session.dto.ts <<'EOF'
export class CreateCourseSessionDto {
  tenantId!: string;

  courseId!: string;

  locationId!: string;

  staffId!: string;

  startAt!: Date;

  endAt!: Date;

  maxParticipants!: number;

  notes?: string;
}
EOF

cat > src/course-sessions/course-sessions.service.ts <<'EOF'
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
EOF

cat > src/course-sessions/course-sessions.controller.ts <<'EOF'
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  CourseSessionsService,
} from './course-sessions.service.js';

import {
  CreateCourseSessionDto,
} from './dto/create-course-session.dto.js';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  PermissionsGuard,
} from '../auth/guards/permissions.guard.js';

import {
  Permissions,
} from '../auth/decorators/permissions.decorator.js';

@Controller('sessions')
export class CourseSessionsController {
  constructor(
    private readonly sessionsService:
      CourseSessionsService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get()
  async findAll() {
    return this.sessionsService.findAll();
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.sessionsService.findOne(id);
  }

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('courses.create')
  @Post()
  async create(
    @Body()
    createCourseSessionDto:
      CreateCourseSessionDto,
  ) {
    return this.sessionsService.create(
      createCourseSessionDto,
    );
  }
}
EOF

cat > src/course-sessions/course-sessions.module.ts <<'EOF'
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
EOF

echo "CourseSessions files created."
