import { IsBoolean } from 'class-validator';

export class DecideTenantApprovalDto {
  @IsBoolean()
  approved!: boolean;
}
