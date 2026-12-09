export class CreateCourseSessionDto {
  tenantId!: string;

  courseId!: string;

  locationId!: string;

  staffId!: string;

  startAt!: Date;

  endAt!: Date;

  maxParticipants!: number;

  notes?: string;
}
