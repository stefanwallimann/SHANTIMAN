import {
  BillingProductType,
} from '../entities/billing-product-type.enum.js';

export class CreateBillingProductDto {

  name!: string;

  description?: string;

  priceAmount!: number;

  priceCurrency!: string;

  membershipProductId?: string;

  type!: BillingProductType;
}
