import { IsBoolean } from 'class-validator';

export class UpdateTenantSelfServiceDto {
  @IsBoolean()
  enabled!: boolean;
}
