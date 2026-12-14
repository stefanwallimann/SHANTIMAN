import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BillingService,
} from './billing.service.js';

describe(
  'BillingService Orchestration',
  () => {

    let service: BillingService;

    let billingProductsRepository: any;
    let membershipProductsRepository: any;
    let billingPurchasesRepository: any;
    let fulfillmentService: any;

    beforeEach(() => {

      billingProductsRepository = {
        findOne: vi.fn(),
      };

      membershipProductsRepository = {};

      billingPurchasesRepository = {
        findOne: vi.fn(),
      };

      fulfillmentService = {
        fulfillPurchase: vi.fn(),
      };

      service =
        new BillingService(
          billingProductsRepository,
          membershipProductsRepository,
          billingPurchasesRepository,
          fulfillmentService,
        );

      vi.spyOn(
        service,
        'completePurchase',
      );

      vi.spyOn(
        service,
        'activatePurchase',
      );
    });

    it(
      'should be defined',
      () => {

        expect(service)
          .toBeDefined();
      },
    );

    it(
      'returns null when purchase does not exist',
      async () => {

        vi.mocked(
          service.completePurchase,
        ).mockResolvedValue(
          null as any,
        );

        const result =
          await service
            .completeAndProcessPurchase(
              'tenant-1',
              'purchase-1',
            );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'throws when billing product is missing',
      async () => {

        vi.mocked(
          service.completePurchase,
        ).mockResolvedValue({
          id: 'purchase-1',
          billingProductId: 'product-1',
        } as any);

        vi.mocked(
          service.activatePurchase,
        ).mockResolvedValue(
          {} as any,
        );

        billingProductsRepository.findOne
          .mockResolvedValue(
            null,
          );

        await expect(
          service.completeAndProcessPurchase(
            'tenant-1',
            'purchase-1',
          ),
        ).rejects.toThrow(
          'BillingProduct not found',
        );
      },
    );

    it(
      'completes activates and fulfills purchase',
      async () => {

        const purchase = {
          id: 'purchase-1',
          billingProductId: 'product-1',
        };

        vi.mocked(
          service.completePurchase,
        ).mockResolvedValue(
          purchase as any,
        );

        vi.mocked(
          service.activatePurchase,
        ).mockResolvedValue(
          { activated: true } as any,
        );

        billingProductsRepository.findOne
          .mockResolvedValue({
            id: 'product-1',
            type: 'MEMBERSHIP',
          });

        fulfillmentService
          .fulfillPurchase
          .mockResolvedValue({
            fulfilled: true,
          });

        const result =
          await service
            .completeAndProcessPurchase(
              'tenant-1',
              'purchase-1',
            );

        expect(
          service.completePurchase,
        ).toHaveBeenCalled();

        expect(
          service.activatePurchase,
        ).toHaveBeenCalled();

        expect(
          fulfillmentService.fulfillPurchase,
        ).toHaveBeenCalled();

        expect(
          result?.fulfillment,
        ).toEqual({
          fulfilled: true,
        });
      },
    );
  },
);
