import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
  DataSource,
} from 'typeorm';

import {
  BillingPurchase,
} from './entities/billing-purchase.entity.js';

import {
  BillingPurchaseStatus,
} from './entities/billing-purchase-status.enum.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

import {
  PurchaseFulfillmentStatus,
} from './entities/purchase-fulfillment-status.enum.js';

import {
  PurchaseActivationStatus,
} from './entities/purchase-activation-status.enum.js';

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

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly membershipTransactionsRepository:
      Repository<MembershipTransaction>,

    private readonly dataSource:
      DataSource,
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

  async fulfillMembershipPurchase(
    purchaseId: string,
  ) {

    const queryRunner =
      this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {

      const purchase =
        await queryRunner.manager.findOne(
          BillingPurchase,
          {
            where: {
              id: purchaseId,
            },
          },
        );

      if (!purchase) {
        throw new Error(
          'Purchase not found',
        );
      }

      if (
        purchase.status !==
        BillingPurchaseStatus.COMPLETED
      ) {
        throw new Error(
          'Purchase is not completed',
        );
      }

      if (
        purchase.activationStatus !==
        PurchaseActivationStatus.ACTIVATED
      ) {
        throw new Error(
          'Purchase is not activated',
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
        await queryRunner.manager.findOne(
          MembershipProduct,
          {
            where: {
              id: purchase.membershipProductId,
            },
          },
        );

      if (!membershipProduct) {
        throw new Error(
          'MembershipProduct not found',
        );
      }

      const membership =
        queryRunner.manager.create(
          Membership,
          {
            tenantId:
              purchase.tenantId,

            userId:
              purchase.userId,

            membershipProductId:
              purchase.membershipProductId,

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
          },
        );

      await queryRunner.manager.save(
        membership,
      );

      if (
        membership.remainingCredits
      ) {

        const transaction =
          queryRunner.manager.create(
            MembershipTransaction,
            {
              tenantId:
                purchase.tenantId,

              membershipId:
                membership.id,

              creditsChange:
                membership.remainingCredits,

              description:
                'INITIAL_CREDITS',
            },
          );

        await queryRunner.manager.save(
          transaction,
        );
      }

      purchase.fulfillmentStatus =
        PurchaseFulfillmentStatus.FULFILLED;

      purchase.fulfilledAt =
        new Date();

      await queryRunner.manager.save(
        purchase,
      );

      await queryRunner.commitTransaction();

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

    } catch (error) {

      await queryRunner.rollbackTransaction();
      throw error;

    } finally {

      await queryRunner.release();
    }
  }
}
