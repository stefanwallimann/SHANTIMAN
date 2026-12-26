import { IsUUID } from 'class-validator';

export class SelectStudioDto {
  @IsUUID()
  tenantId!: string;
}
