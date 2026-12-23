import {
  IsArray, ArrayNotEmpty, ArrayUnique,
  IsUUID,
} from 'class-validator';

import { UpdateLessonSeriesDto } from './update-lesson-series.dto.js';

export class UpdateSelectedLessonsDto extends UpdateLessonSeriesDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  lessonIds!: string[];
}
