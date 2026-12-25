import { IsUUID } from 'class-validator';

export class CourseTrainerDto {
  @IsUUID()
  userId!: string;
}
