export class CreateCourseDto {
  tenantId!: string;

  title!: string;

  description?: string;

  durationMinutes!: number;

  maxParticipants!: number;

  level!: string;

  color?: string;
}
