import { IsIn } from 'class-validator';
import type { CourseStatus } from '../course-status.rules.js';

export class ChangeCourseStatusDto {
  @IsIn(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'CANCELLED'])
  status!: CourseStatus;
}
