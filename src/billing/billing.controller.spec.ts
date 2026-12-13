import {
  Test,
} from '@nestjs/testing';

import {
  BillingController,
} from './billing.controller.js';

import {
  BillingService,
} from './billing.service.js';

describe(
  'BillingController',
  () => {

    let controller:
      BillingController;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({

            controllers: [
              BillingController,
            ],

            providers: [
              {
                provide:
                  BillingService,

                useValue: {
                  create:
                    async () => ({}),

                  findAll:
                    async () => [],

                  findActive:
                    async () => [],

                  getById:
                    async () => ({}),

                  update:
                    async () => ({}),

                  deactivate:
                    async () => ({}),
                },
              },
            ],
          }).compile();

        controller =
          module.get(
            BillingController,
          );
      },
    );

    it(
      'should be defined',
      () => {

        expect(controller)
          .toBeDefined();
      },
    );
  },
);
