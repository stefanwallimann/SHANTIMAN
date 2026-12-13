import {
  Test,
} from '@nestjs/testing';

import {
  GdprController,
} from './gdpr.controller.js';

import {
  GdprService,
} from './gdpr.service.js';

describe(
  'GdprController',
  () => {

    let controller:
      GdprController;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            controllers: [
              GdprController,
            ],

            providers: [
              {
                provide:
                  GdprService,

                useValue: {
                  exportUserData:
                    async () => ({}),

                  deleteMyAccount:
                    async () => ({
                      success: true,
                    }),
                },
              },
            ],
          }).compile();

        controller =
          module.get(
            GdprController,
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
