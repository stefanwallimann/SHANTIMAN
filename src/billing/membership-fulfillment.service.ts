import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  BillingPurchase,
} from './entities/billing-purchase.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  PurchaseFulfillmentStatus,
} from './entities/purchase-fulfillment-status.enum.js';

@Injectable()
export class MembershipFulfillmentService {

  constructor(

    @InjectRepository(
      BillingPurchase,
    )
    private readonly billingPurchasesRepository:
      Repository<BillingPurchase>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly membershipProductsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,
  ) {}

  private calculateExpiryDate(
    validityDays?: number,
  ) {

    if (!validityDays) {
      return undefined;
    }

    const expiresAt =
      new Date();

    expiresAt.setDate(
      expiresAt.getDate()
      + validityDays,
    );

    return expiresAt;
  }

  private async createMembership(
    purchase: BillingPurchase,
    membershipProduct: MembershipProduct,
  ) {

    const membership =
      this.membershipsRepository.create({

        tenantId:
          purchase.tenantId,

        userId:
          purchase.userId,

        membershipProductId:
          purchase.membershipProductId!,

        status:
          'ACTIVE',

        startsAt:
          new Date(),

        expiresAt:
          this.calculateExpiryDate(
            membershipProduct.validityDays,
          ),

        remainingCredits:
          membershipProduct.credits,
      });

    return this.membershipsRepository.save(
      membership,
    );
  }

  async fulfillMembershipPurchase(
    purchaseId: string,
  ) {

    const purchase =
      await this.billingPurchasesRepository.findOne({
        where: {
          id: purchaseId,
        },
      });

    if (!purchase) {
      throw new Error(
        'Purchase not found',
      );
    }

    if (
      purchase.fulfillmentStatus ===
      PurchaseFulfillmentStatus.FULFILLED
    ) {
      throw new Error(
        'Purchase already fulfilled',
      );
    }

    if (
      !purchase.membershipProductId
    ) {
      throw new Error(
        'Purchase has no membership product',
      );
    }

    const membershipProduct =
      await this.membershipProductsRepository.findOne({
        where: {
          id: purchase.membershipProductId,
        },
      });

    if (!membershipProduct) {
      throw new Error(
        'MembershipProduct not found',
      );
    }

    const membership =
      await this.createMembership(
        purchase,
        membershipProduct,
      );

    purchase.fulfillmentStatus =
      PurchaseFulfillmentStatus.FULFILLED;

    purchase.fulfilledAt =
      new Date();

    await this.billingPurchasesRepository
      .save(
        purchase,
      );

    return {
      success: true,
      purchaseId,
      fulfillmentType:
        'MEMBERSHIP',
      membershipCreated:
        true,
      membershipId:
        membership.id,
      credits:
        membership.remainingCredits,
      expiresAt:
        membership.expiresAt,
      fulfillmentStatus:
        purchase.fulfillmentStatus,
    };
  }
}
