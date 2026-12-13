import {
  Injectable,
} from '@nestjs/common';

@Injectable()
export class MembershipFulfillmentService {

  async fulfillMembershipPurchase(
    purchaseId: string,
  ) {

    return {
      success: true,
      purchaseId,
      fulfillmentType:
        'MEMBERSHIP',
      membershipCreated:
        false,
    };
  }
}
