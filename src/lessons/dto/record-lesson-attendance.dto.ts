import { IsIn } from 'class-validator';

export class RecordLessonAttendanceDto {
  @IsIn(['PRESENT', 'ABSENT'])
  status!: "PRESENT" | "ABSENT";
}
