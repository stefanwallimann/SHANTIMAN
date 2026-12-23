import { IsIn } from 'class-validator';
import type { LessonStatus } from '../lesson-status.rules.js';

export class ChangeLessonStatusDto {
  @IsIn(['DRAFT', 'SCHEDULED', 'COMPLETED', 'CANCELLED'])
  status!: LessonStatus;
}
