import {
  Injectable,
} from '@nestjs/common';

import {
  BillingProductType,
} from './entities/billing-product-type.enum.js';

@Injectable()
export class BillingFulfillmentService {

  determineFulfillmentType(
    productType: BillingProductType,
  ) {

    switch (
      productType
    ) {

      case BillingProductType.MEMBERSHIP:
        return 'MEMBERSHIP_FULFILLMENT';

      case BillingProductType.WORKSHOP:
        return 'WORKSHOP_FULFILLMENT';

      case BillingProductType.COURSE:
        return 'COURSE_FULFILLMENT';

      case BillingProductType.EVENT:
        return 'EVENT_FULFILLMENT';

      case BillingProductType.SERVICE:
        return 'SERVICE_FULFILLMENT';

      default:
        return 'UNKNOWN';
    }
  }

  async fulfillPurchase(
    purchaseId: string,
    productType:
      BillingProductType,
  ) {

    const fulfillmentType =
      this.determineFulfillmentType(
        productType,
      );

    return {
      success: true,
      purchaseId,
      fulfillmentType,
      fulfilled: false,
    };
  }
}
