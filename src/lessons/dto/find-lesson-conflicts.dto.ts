import {
  ArrayMaxSize, ArrayUnique, IsArray, IsInt, IsISO8601, IsOptional, IsString,
  IsUUID, Max, MaxLength, Min,
} from 'class-validator';

/**
 * Planned change: either existing lessons (lessonIds) or new ones (startsAt,
 * optionally count weeks). Omitted fields keep the current value; null means
 * the course default.
 */
export class FindLessonConflictsDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsUUID(undefined, { each: true })
  lessonIds?: string[];

  @IsOptional()
  @IsISO8601()
  startsAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(104)
  count?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  locationOverride?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationOverrideMinutes?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  trainerIds?: string[];
}
