import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  PurchaseFulfillmentStatus,
} from './entities/purchase-fulfillment-status.enum.js';

import {
  PurchaseActivationStatus,
} from './entities/purchase-activation-status.enum.js';

import {
  BillingPurchaseStatus,
} from './entities/billing-purchase-status.enum.js';

import {
  MembershipFulfillmentService,
} from './membership-fulfillment.service.js';

describe(
  'MembershipFulfillmentService Lifecycle Guards',
  () => {

    let service:
      MembershipFulfillmentService;

    let queryRunner: any;

    beforeEach(() => {

      queryRunner = {
        connect: vi.fn(),
        startTransaction: vi.fn(),
        commitTransaction: vi.fn(),
        rollbackTransaction: vi.fn(),
        release: vi.fn(),

        manager: {
          findOne: vi.fn(),
          create: vi.fn(),
          save: vi.fn(),
        },
      };

      service =
        new MembershipFulfillmentService(
          {} as any,
          {} as any,
          {} as any,
          {} as any,
          {
            createQueryRunner:
              () => queryRunner,
          } as any,
        );
    });

    it(
      'rejects PENDING purchase',
      async () => {

        queryRunner.manager.findOne
          .mockResolvedValueOnce({
            id: 'purchase-1',

            status:
              BillingPurchaseStatus.PENDING,

            activationStatus:
              PurchaseActivationStatus.NOT_ACTIVATED,

            fulfillmentStatus:
              PurchaseFulfillmentStatus.NOT_FULFILLED,
          });

        await expect(
          service.fulfillMembershipPurchase(
            'purchase-1',
          ),
        ).rejects.toThrow(
          'Purchase is not completed',
        );
      },
    );

    it(
      'rejects COMPLETED but not activated purchase',
      async () => {

        queryRunner.manager.findOne
          .mockResolvedValueOnce({
            id: 'purchase-2',

            status:
              BillingPurchaseStatus.COMPLETED,

            activationStatus:
              PurchaseActivationStatus.NOT_ACTIVATED,

            fulfillmentStatus:
              PurchaseFulfillmentStatus.NOT_FULFILLED,
          });

        await expect(
          service.fulfillMembershipPurchase(
            'purchase-2',
          ),
        ).rejects.toThrow(
          'Purchase is not activated',
        );
      },
    );

    it(
      'rejects already fulfilled purchase',
      async () => {

        queryRunner.manager.findOne
          .mockResolvedValueOnce({
            id: 'purchase-3',

            status:
              BillingPurchaseStatus.COMPLETED,

            activationStatus:
              PurchaseActivationStatus.ACTIVATED,

            fulfillmentStatus:
              PurchaseFulfillmentStatus.FULFILLED,
          });

        await expect(
          service.fulfillMembershipPurchase(
            'purchase-3',
          ),
        ).rejects.toThrow(
          'Purchase already fulfilled',
        );
      },
    );
  },
);
