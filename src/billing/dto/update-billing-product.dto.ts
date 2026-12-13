import {
  BillingProductType,
} from '../entities/billing-product-type.enum.js';

export class UpdateBillingProductDto {

  name?: string;

  description?: string;

  priceAmount?: number;

  priceCurrency?: string;

  membershipProductId?: string;

  type?: BillingProductType;
}
