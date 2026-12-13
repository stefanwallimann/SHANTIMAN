import {
  Test,
} from '@nestjs/testing';

import {
  BillingFulfillmentService,
} from './billing-fulfillment.service.js';

describe(
  'BillingFulfillmentService',
  () => {

    let service:
      BillingFulfillmentService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [
              BillingFulfillmentService,
            ],
          }).compile();

        service =
          module.get(
            BillingFulfillmentService,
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
