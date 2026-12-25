import { IsUUID } from 'class-validator';

export class StudioOwnerDto {
  @IsUUID()
  userId!: string;
}
