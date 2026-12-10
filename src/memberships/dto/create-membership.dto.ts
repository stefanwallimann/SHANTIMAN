import {
  IsUUID,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreateMembershipDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  membershipProductId!: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
