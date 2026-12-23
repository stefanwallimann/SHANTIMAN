import {
  IsString, IsOptional, MaxLength, MinLength,
  IsInt, Min, IsBoolean,
} from 'class-validator';

export class UpdateCourseDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  remarks?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  defaultLocation?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  defaultDurationMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  defaultCapacity?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  minimumParticipants?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  registrationDeadlineMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cancellationDeadlineMinutes?: number;

  @IsOptional()
  @IsBoolean()
  lessonCheckinEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;
}
