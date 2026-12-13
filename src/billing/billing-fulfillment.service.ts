import {
  Injectable,
} from '@nestjs/common';

import {
  BillingProductType,
} from './entities/billing-product-type.enum.js';

import {
  MembershipFulfillmentService,
} from './membership-fulfillment.service.js';

@Injectable()
export class BillingFulfillmentService {

  constructor(
    private readonly membershipFulfillmentService:
      MembershipFulfillmentService,
  ) {}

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

    if (
      productType ===
      BillingProductType.MEMBERSHIP
    ) {

      return this
        .membershipFulfillmentService
        .fulfillMembershipPurchase(
          purchaseId,
        );
    }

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
