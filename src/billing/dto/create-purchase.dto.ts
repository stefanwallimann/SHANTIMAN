import {
  IsUUID,
  IsOptional,
} from 'class-validator';

export class CreatePurchaseDto {

  @IsUUID()
  billingProductId!: string;

  @IsOptional()
  @IsUUID()
  membershipProductId?: string;

  @IsUUID()
  userId!: string;
}
