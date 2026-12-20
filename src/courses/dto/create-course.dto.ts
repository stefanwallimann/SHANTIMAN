import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  IsOptional,
  Matches,
  IsInt,
  Min,
  Max,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CourseScheduleEntryDto } from './course-schedule-entry.dto.js';

export const COURSE_CONTENTS = [
  'PILATES',
  'YOGA',
  'YOGILATES',
  'MEDITATION',
  'SINGING_BOWLS',
  'RHYTHMIC_MOVEMENT',
  'OTHER',
] as const;
export const PARTICIPANT_FOCUS = [
  'EVERYONE',
  'TEENAGERS',
  'ADULTS',
  'SENIORS',
] as const;
export const COURSE_TYPES = [
  'UNLIMITED',
  'LIMITED',
  'SINGLE',
  'RECURRING',
] as const;

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  title!: string;
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  description!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(COURSE_CONTENTS, { each: true })
  courseContents!: string[];
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(PARTICIPANT_FOCUS, { each: true })
  participantFocus!: string[];
  @IsString()
  @IsIn(COURSE_TYPES)
  courseType!: string;
  @IsBoolean()
  isPublished!: boolean;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate?: string | null;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate?: string | null;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  executionDate?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays?: number[] | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseScheduleEntryDto)
  scheduleEntries?: CourseScheduleEntryDto[];
}
