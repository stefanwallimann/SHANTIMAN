import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  BillingService,
} from './billing.service.js';

import {
  BillingFulfillmentService,
} from './billing-fulfillment.service.js';

import {
  BillingProduct,
} from './entities/billing-product.entity.js';

import {
  MembershipProduct,
} from '../memberships/entities/membership-product.entity.js';

import {
  BillingPurchase,
} from './entities/billing-purchase.entity.js';

describe(
  'BillingService',
  () => {

    let service:
      BillingService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [

              BillingService,

              {
                provide:
                  getRepositoryToken(
                    BillingProduct,
                  ),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    MembershipProduct,
                  ),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    BillingPurchase,
                  ),
                useValue: {},
              },

              {
                provide:
                  BillingFulfillmentService,
                useValue: {},
              },
            ],
          }).compile();

        service =
          module.get(
            BillingService,
          );
      },
    );

    it(
      'should be defined',
      () => {

        expect(service)
          .toBeDefined();
      },
    );
  },
);
