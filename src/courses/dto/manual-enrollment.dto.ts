import { IsUUID, IsOptional, IsBoolean } from 'class-validator';

export class ManualEnrollmentDto {
  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsBoolean()
  allowOverbook?: boolean;
}
