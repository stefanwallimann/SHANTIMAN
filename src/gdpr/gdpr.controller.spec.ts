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
      'uses the authenticated user id',
      async () => {
        const service = {
          exportUserData: vi.fn(),
          deleteMyAccount: vi.fn(),
        };
        const target = new GdprController(service as any);
        const req = { user: { userId: 'user-1' } };

        await target.exportData(req);
        await target.deleteAccount(req);

        expect(service.exportUserData).toHaveBeenCalledWith('user-1');
        expect(service.deleteMyAccount).toHaveBeenCalledWith('user-1');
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
