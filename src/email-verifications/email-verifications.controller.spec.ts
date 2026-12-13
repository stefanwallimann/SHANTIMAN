import {
  Test,
} from '@nestjs/testing';

import {
  EmailVerificationsController,
} from './email-verifications.controller.js';

import {
  EmailVerificationsService,
} from './email-verifications.service.js';

describe(
  'EmailVerificationsController',
  () => {

    let controller:
      EmailVerificationsController;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            controllers: [
              EmailVerificationsController,
            ],
            providers: [
              {
                provide:
                  EmailVerificationsService,
                useValue: {},
              },
            ],
          }).compile();

        controller =
          module.get(
            EmailVerificationsController,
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
