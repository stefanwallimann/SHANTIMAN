export class CreateMembershipProductDto {
  name!: string;

  type!: string;

  credits?: number;

  usageLimit?: number;

  usagePeriod?: string;

  validityDays?: number;

  price!: number;

  currency!: string;

  description?: string;
}
