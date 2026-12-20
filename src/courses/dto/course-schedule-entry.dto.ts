import { IsInt, IsUUID, Matches, Min, ValidateIf } from 'class-validator';

export class CourseScheduleEntryDto {
  // Undefined means new entry; null and malformed IDs are rejected.
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsUUID('4')
  id?: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  executionDate!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @IsInt()
  @Min(1)
  durationMinutes!: number;
}
