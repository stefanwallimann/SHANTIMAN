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
  BillingProduct,
} from './entities/billing-product.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  BillingPurchase,
} from './entities/billing-purchase.entity.js';

import {
  BillingPurchaseStatus,
} from './entities/billing-purchase-status.enum.js';

import {
  BillingFulfillmentService,
} from './billing-fulfillment.service.js';

import {
  PurchaseActivationStatus,
} from './entities/purchase-activation-status.enum.js';

import {
  CreateBillingProductDto,
} from './dto/create-billing-product.dto.js';

import {
  UpdateBillingProductDto,
} from './dto/update-billing-product.dto.js';

@Injectable()
export class BillingService {

  private async validateMembershipProduct(
    tenantId: string,
    membershipProductId?: string,
  ) {

    if (!membershipProductId) {
      return;
    }

    const membershipProduct =
      await this.membershipProductsRepository.findOne({
        where: {
          id: membershipProductId,
          tenantId,
        },
      });

    if (!membershipProduct) {
      throw new Error(
        'MembershipProduct not found',
      );
    }
  }


  constructor(

    @InjectRepository(
      BillingProduct,
    )
    private readonly billingProductsRepository:
      Repository<BillingProduct>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly membershipProductsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      BillingPurchase,
    )
    private readonly billingPurchasesRepository:
      Repository<BillingPurchase>,

    private readonly billingFulfillmentService:
      BillingFulfillmentService,
  ) {}

  async create(
    tenantId: string,
    dto: CreateBillingProductDto,
  ) {
    const product =
      this.billingProductsRepository.create({

        tenantId,

        name:
          dto.name,

        description:
          dto.description,

        active:
          true,

        priceAmount:
          dto.priceAmount,

        priceCurrency:
          dto.priceCurrency,

        membershipProductId:
          dto.membershipProductId,

        type:
          dto.type,
      });

    return this.billingProductsRepository
      .save(product);
  }

  async findAll(
    tenantId: string,
  ) {

    return this.billingProductsRepository.find({
      where: {
        tenantId,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async deactivate(
    tenantId: string,
    productId: string,
  ) {
    const product =
      await this.billingProductsRepository.findOne({
        where: {
          id: productId,
          tenantId,
        },
      });

    if (!product) {
      return null;
    }

    product.active =
      false;

    return this.billingProductsRepository.save(
      product,
    );
  }


  async getById(
    tenantId: string,
    productId: string,
  ) {

    return this.billingProductsRepository.findOne({
      where: {
        id: productId,
        tenantId,
      },
    });
  }

  async findActive(
    tenantId: string,
  ) {

    return this.billingProductsRepository.find({
      where: {
        tenantId,
        active: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async update(
    tenantId: string,
    productId: string,
    dto: UpdateBillingProductDto,
  ) {

    await this.validateMembershipProduct(
      tenantId,
      dto.membershipProductId,
    );

    const product =
      await this.billingProductsRepository.findOne({
        where: {
          id: productId,
          tenantId,
        },
      });

    if (!product) {
      return null;
    }

    Object.assign(
      product,
      dto,
    );

    return this.billingProductsRepository.save(
      product,
    );
  }





  async createPurchase(
    tenantId: string,
    billingProductId: string,
    userId: string,
    membershipProductId?: string,
  ) {

    const purchase =
      this.billingPurchasesRepository.create({

        tenantId,

        billingProductId,

        membershipProductId,

        userId,

        status:
          BillingPurchaseStatus.PENDING,

        activationStatus:
          PurchaseActivationStatus.NOT_ACTIVATED,

        purchaseDate:
          new Date(),
      });

    return this.billingPurchasesRepository.save(
      purchase,
    );
  }

  async completePurchase(
    tenantId: string,
    purchaseId: string,
  ) {

    const purchase =
      await this.billingPurchasesRepository.findOne({
        where: {
          id: purchaseId,
          tenantId,
        },
      });

    if (!purchase) {
      return null;
    }

    purchase.status =
      BillingPurchaseStatus.COMPLETED;

    return this.billingPurchasesRepository.save(
      purchase,
    );
  }



  async completeAndProcessPurchase(
    tenantId: string,
    purchaseId: string,
  ) {

    const purchase =
      await this.completePurchase(
        tenantId,
        purchaseId,
      );

    if (!purchase) {
      return null;
    }

    const activated =
      await this.activatePurchase(
        tenantId,
        purchase.id,
      );

    const billingProduct =
      await this.billingProductsRepository.findOne({
        where: {
          id:
            purchase.billingProductId,
          tenantId,
        },
      });

    if (!billingProduct) {
      throw new Error(
        'BillingProduct not found',
      );
    }

    const fulfillment =
      await this.billingFulfillmentService
        .fulfillPurchase(
          purchase.id,
          billingProduct.type,
        );

    return {
      purchase,
      activated,
      fulfillment,
    };
  }


  async findPurchases(
    tenantId: string,
  ) {

    return this.billingPurchasesRepository.find({
      where: {
        tenantId,
      },

      order: {
        purchaseDate: 'DESC',
      },
    });
  }


  async getPurchaseDetails(
    tenantId: string,
    purchaseId: string,
  ) {

    const purchase =
      await this.billingPurchasesRepository.findOne({
        where: {
          id: purchaseId,
          tenantId,
        },
      });

    if (!purchase) {
      return null;
    }

    const billingProduct =
      await this.billingProductsRepository.findOne({
        where: {
          id: purchase.billingProductId,
          tenantId,
        },
      });

    let membershipProduct = null;

    if (
      purchase.membershipProductId
    ) {

      membershipProduct =
        await this.membershipProductsRepository.findOne({
          where: {
            id:
              purchase.membershipProductId,
            tenantId,
          },
        });
    }

    return {
      purchase,

      billingProduct,

      membershipProduct,

      activationStatus:
        purchase.activationStatus,

      fulfilledAt:
        purchase.fulfilledAt,

      fulfillmentStatus:
        purchase.fulfillmentStatus,
    };
  }


  async findPurchaseById(
    tenantId: string,
    purchaseId: string,
  ) {

    return this.billingPurchasesRepository.findOne({
      where: {
        id: purchaseId,
        tenantId,
      },
    });
  }


  async activatePurchase(
    tenantId: string,
    purchaseId: string,
  ) {

    const purchase =
      await this.billingPurchasesRepository.findOne({
        where: {
          id: purchaseId,
          tenantId,
        },
      });

    if (!purchase) {
      return null;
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
      purchase.activationStatus ===
      PurchaseActivationStatus.ACTIVATED
    ) {
      return purchase;
    }

    purchase.activationStatus =
      PurchaseActivationStatus.ACTIVATED;

    purchase.activatedAt =
      new Date();

    return this.billingPurchasesRepository.save(
      purchase,
    );
  }

}
