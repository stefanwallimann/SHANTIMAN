import { IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, Min } from 'class-validator';

export class CreateCourseSessionDto {
  @IsUUID()
  courseId!: string;

  @IsUUID()
  locationId!: string;

  @IsUUID()
  staffId!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/)
  startAt!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/)
  endAt!: string;

  @IsInt()
  @Min(1)
  maxParticipants!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
