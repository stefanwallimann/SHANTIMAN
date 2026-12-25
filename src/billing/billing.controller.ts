import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard.js';

import {
  TenantId,
} from '../auth/decorators/tenant-id.decorator.js';

import {
  BillingService,
} from './billing.service.js';

import {
  CreateBillingProductDto,
} from './dto/create-billing-product.dto.js';

import {
  UpdateBillingProductDto,
} from './dto/update-billing-product.dto.js';

import {
  CreatePurchaseDto,
} from './dto/create-purchase.dto.js';

import {
  RolesGuard,
} from '../auth/guards/roles.guard.js';

import {
  Roles,
} from '../auth/decorators/roles.decorator.js';

import {
  TenantContextGuard,
} from '../auth/guards/tenant-context.guard.js';

@Controller(
  'billing',
)
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  RolesGuard,
)
@Roles('BUSINESS_OWNER')
export class BillingController {

  constructor(
    private readonly billingService:
      BillingService,
  ) {}


  @Post('purchases')
  createPurchase(

    @TenantId()
    tenantId: string,

    @Body()
    dto: CreatePurchaseDto,
  ) {

    return this.billingService.createPurchase(
      tenantId,
      dto.billingProductId,
      dto.userId,
      dto.membershipProductId,
    );
  }


  @Patch(
    'purchases/:id/complete-and-process',
  )
  completeAndProcessPurchase(

    @TenantId()
    tenantId: string,

    @Param('id')
    purchaseId: string,
  ) {

    return this.billingService
      .completeAndProcessPurchase(
        tenantId,
        purchaseId,
      );
  }



  @Patch('purchases/:id/complete')
  completePurchase(

    @TenantId()
    tenantId: string,

    @Param('id')
    purchaseId: string,
  ) {

    return this.billingService.completePurchase(
      tenantId,
      purchaseId,
    );
  }



  @Post('products')
  createProduct(
    @TenantId()
    tenantId: string,

    @Body()
    dto: CreateBillingProductDto,
  ) {

    return this.billingService.create(
      tenantId,
      dto,
    );
  }

  @Get('products')
  getProducts(
    @TenantId()
    tenantId: string,
  ) {

    return this.billingService.findAll(
      tenantId,
    );
  }


  @Get('products/active')
  getActiveProducts(
    @TenantId()
    tenantId: string,
  ) {

    return this.billingService.findActive(
      tenantId,
    );
  }

  @Get('products/:id')
  getProduct(
    @TenantId()
    tenantId: string,

    @Param('id')
    productId: string,
  ) {

    return this.billingService.getById(
      tenantId,
      productId,
    );
  }

  @Patch('products/:id')
  updateProduct(

    @TenantId()
    tenantId: string,

    @Param('id')
    productId: string,

    @Body()
    dto: UpdateBillingProductDto,
  ) {

    return this.billingService.update(
      tenantId,
      productId,
      dto,
    );
  }



  @Get('purchases')
  getPurchases(
    @TenantId()
    tenantId: string,
  ) {

    return this.billingService.findPurchases(
      tenantId,
    );
  }


  @Get('purchases/:id/details')
  getPurchaseDetails(

    @TenantId()
    tenantId: string,

    @Param('id')
    purchaseId: string,
  ) {

    return this.billingService.getPurchaseDetails(
      tenantId,
      purchaseId,
    );
  }


  @Get('purchases/:id')
  getPurchase(
    @TenantId()
    tenantId: string,

    @Param('id')
    purchaseId: string,
  ) {

    return this.billingService.findPurchaseById(
      tenantId,
      purchaseId,
    );
  }



  @Patch(
    'products/:id/deactivate',
  )
  deactivateProduct(
    @TenantId()
    tenantId: string,

    @Param('id')
    productId: string,
  ) {

    return this.billingService.deactivate(
      tenantId,
      productId,
    );
  }
}
