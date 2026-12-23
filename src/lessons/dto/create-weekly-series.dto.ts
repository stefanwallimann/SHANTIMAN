import { IsInt, Min, Max } from 'class-validator';
import { CreateLessonDto } from './create-lesson.dto.js';

export class CreateWeeklySeriesDto extends CreateLessonDto {
  @IsInt()
  @Min(1)
  @Max(104)
  count!: number;
}
