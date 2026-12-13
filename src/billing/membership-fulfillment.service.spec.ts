import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  DataSource,
} from 'typeorm';

import {
  MembershipFulfillmentService,
} from './membership-fulfillment.service.js';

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
  MembershipTransaction,
} from '../memberships/entities/membership-transaction.entity.js';

describe(
  'MembershipFulfillmentService',
  () => {

    let service:
      MembershipFulfillmentService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [

              MembershipFulfillmentService,

              {
                provide:
                  getRepositoryToken(
                    BillingPurchase,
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
                    Membership,
                  ),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    MembershipTransaction,
                  ),
                useValue: {},
              },

              {
                provide:
                  DataSource,
                useValue: {},
              },
            ],
          }).compile();

        service =
          module.get(
            MembershipFulfillmentService,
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
