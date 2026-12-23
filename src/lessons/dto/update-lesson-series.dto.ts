import {
  IsOptional, IsString, MaxLength,
  IsInt, Min,
} from 'class-validator';

export class UpdateLessonSeriesDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  locationOverride?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationOverrideMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacityOverride?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minimumParticipantsOverride?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  registrationDeadlineOverrideMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cancellationDeadlineOverrideMinutes?: number;
}
