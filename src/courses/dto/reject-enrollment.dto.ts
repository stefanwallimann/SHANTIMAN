import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectEnrollmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
