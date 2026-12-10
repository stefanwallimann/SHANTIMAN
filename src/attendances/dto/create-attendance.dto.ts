import {
  IsUUID,
  IsOptional,
} from 'class-validator';

export class CreateAttendanceDto {
  @IsUUID()
  bookingId!: string;

  @IsOptional()
  @IsUUID()
  membershipId?: string;
}
