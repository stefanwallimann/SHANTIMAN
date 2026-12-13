import {
  Test,
} from '@nestjs/testing';

import {
  MembershipFulfillmentService,
} from './membership-fulfillment.service.js';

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
