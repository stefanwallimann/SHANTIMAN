import { Injectable, ForbiddenException, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';

import { CourseEnrollment } from './entities/course-enrollment.entity.js';
import { Course } from './entities/course.entity.js';
import { assertEnrollmentStatusTransition, EnrollmentStatus } from './course-enrollment-status.rules.js';
import { CoursesService } from './courses.service.js';
import { TenantRoleResolverService } from '../auth/tenant-role-resolver.service.js';

@Injectable()
export class CourseEnrollmentService {
  constructor(
    @InjectRepository(CourseEnrollment)
    private readonly enrollments: Repository<CourseEnrollment>,
    private readonly coursesService: CoursesService,
    private readonly roleResolver: TenantRoleResolverService,
    private readonly dataSource: DataSource,
  ) {}

  async assertCanRequest(tenantId: string, userId: string): Promise<void> {
    const access = await this.roleResolver.resolve(tenantId, userId);
    if (!access.roles.includes('MEMBER')) {
      throw new ForbiddenException('MEMBER access required');
    }
  }

  async assertCanDecide(
    tenantId: string, courseId: string, actorId: string,
  ): Promise<void> {
    const course = await this.coursesService.findOne(tenantId, courseId);
    const access = await this.roleResolver.resolve(tenantId, actorId);

    if (access.roles.includes('BUSINESS_OWNER')) return;

    if (
      access.roles.includes('STAFF_MEMBER') &&
      course.responsibleTrainerId === actorId
    ) return;

    throw new ForbiddenException('Enrollment decision not permitted');
  }
  async requestEnrollment(
    tenantId: string,
    courseId: string,
    userId: string,
  ): Promise<CourseEnrollment> {
    await this.assertCanRequest(tenantId, userId);

    return this.dataSource.transaction(async (manager) => {
      const course = await manager.getRepository(Course)
        .createQueryBuilder('course')
        .setLock('pessimistic_write')
        .where('course.tenantId = :tenantId', { tenantId })
        .andWhere('course.id = :courseId', { courseId })
        .getOne();

      if (!course) throw new NotFoundException('Course not found');

      if (course.status !== 'PUBLISHED') {
        throw new BadRequestException('Course is not open for enrollment');
      }

      const repo = manager.getRepository(CourseEnrollment);

      const approved = await repo.count({
        where: { tenantId, courseId, status: 'APPROVED' },
      });

      if (approved >= course.defaultCapacity) {
        throw new ConflictException('Course capacity reached');
      }

      const existing = await repo.findOne({
        where: [
          { tenantId, courseId, userId, status: 'PENDING' },
          { tenantId, courseId, userId, status: 'APPROVED' },
        ],
      });

      if (existing) {
        throw new ConflictException('Active enrollment already exists');
      }

      return repo.save(repo.create({
        tenantId, courseId, userId, status: 'PENDING',
      }));
    });
  }

  async withdrawEnrollment(
    tenantId: string,
    enrollmentId: string,
    userId: string,
  ): Promise<CourseEnrollment> {
    await this.assertCanRequest(tenantId, userId);

    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(CourseEnrollment);

      const enrollment = await repo
        .createQueryBuilder('enrollment')
        .setLock('pessimistic_write')
        .where('enrollment.id = :enrollmentId', { enrollmentId })
        .andWhere('enrollment.tenantId = :tenantId', { tenantId })
        .andWhere('enrollment.userId = :userId', { userId })
        .getOne();

      if (!enrollment) {
        throw new NotFoundException('Enrollment not found');
      }

      assertEnrollmentStatusTransition(
        enrollment.status as EnrollmentStatus,
        'WITHDRAWN',
      );

      enrollment.status = 'WITHDRAWN';
      return repo.save(enrollment);
    });
  }

}
