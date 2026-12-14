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

import {
  BillingPurchaseStatus,
} from './entities/billing-purchase-status.enum.js';

import {
  PurchaseActivationStatus,
} from './entities/purchase-activation-status.enum.js';

describe(
  'BillingService',
  () => {

    let service: BillingService;

    let billingProductsRepository: any;
    let membershipProductsRepository: any;
    let billingPurchasesRepository: any;
    let fulfillmentService: any;

    beforeEach(() => {

      billingProductsRepository = {
        create: vi.fn(v => v),
        save: vi.fn(v => v),
        find: vi.fn(),
        findOne: vi.fn(),
      };

      membershipProductsRepository = {
        findOne: vi.fn(),
      };

      billingPurchasesRepository = {
        create: vi.fn(v => v),
        save: vi.fn(v => v),
        find: vi.fn(),
        findOne: vi.fn(),
      };

      fulfillmentService = {
        fulfillPurchase: vi.fn(),
      };

      service = new BillingService(
        billingProductsRepository,
        membershipProductsRepository,
        billingPurchasesRepository,
        fulfillmentService,
      );
    });

    it('creates billing product', async () => {

      const result =
        await service.create(
          'tenant-1',
          {
            name: 'Test',
            description: 'Description',
            priceAmount: 100,
            priceCurrency: 'CHF',
            type: 'MEMBERSHIP',
          } as any,
        );

      expect(
        billingProductsRepository.create,
      ).toHaveBeenCalled();

      expect(result)
        .toBeDefined();
    });

    it('findAll delegates repository', async () => {

      billingProductsRepository.find
        .mockResolvedValue([]);

      await service.findAll(
        'tenant-1',
      );

      expect(
        billingProductsRepository.find,
      ).toHaveBeenCalled();
    });

    it('findActive delegates repository', async () => {

      billingProductsRepository.find
        .mockResolvedValue([]);

      await service.findActive(
        'tenant-1',
      );

      expect(
        billingProductsRepository.find,
      ).toHaveBeenCalled();
    });

    it('getById delegates repository', async () => {

      billingProductsRepository.findOne
        .mockResolvedValue({
          id: '1',
        });

      const result =
        await service.getById(
          'tenant-1',
          '1',
        );

      expect(
        result?.id,
      ).toBe('1');
    });

    it('deactivate returns null when product missing', async () => {

      billingProductsRepository.findOne
        .mockResolvedValue(null);

      const result =
        await service.deactivate(
          'tenant-1',
          'missing',
        );

      expect(result)
        .toBeNull();
    });

    it('deactivate sets active false', async () => {

      const product = {
        active: true,
      };

      billingProductsRepository.findOne
        .mockResolvedValue(product);

      await service.deactivate(
        'tenant-1',
        '1',
      );

      expect(
        product.active,
      ).toBe(false);
    });

    it('createPurchase creates pending purchase', async () => {

      const purchase =
        await service.createPurchase(
          'tenant',
          'product',
          'user',
        );

      expect(
        purchase.status,
      ).toBe(
        BillingPurchaseStatus.PENDING,
      );
    });

    it('completePurchase returns null when missing', async () => {

      billingPurchasesRepository.findOne
        .mockResolvedValue(null);

      const result =
        await service.completePurchase(
          'tenant',
          'missing',
        );

      expect(result)
        .toBeNull();
    });

    it('activatePurchase rejects incomplete purchase', async () => {

      billingPurchasesRepository.findOne
        .mockResolvedValue({
          status:
            BillingPurchaseStatus.PENDING,
        });

      await expect(
        service.activatePurchase(
          'tenant',
          '1',
        ),
      ).rejects.toThrow(
        'Purchase is not completed',
      );
    });

    it('activatePurchase activates completed purchase', async () => {

      const purchase = {
        status:
          BillingPurchaseStatus.COMPLETED,

        activationStatus:
          PurchaseActivationStatus.NOT_ACTIVATED,
      };

      billingPurchasesRepository.findOne
        .mockResolvedValue(
          purchase,
        );

      await service.activatePurchase(
        'tenant',
        '1',
      );

      expect(
        purchase.activationStatus,
      ).toBe(
        PurchaseActivationStatus.ACTIVATED,
      );
    });

    it('findPurchases delegates repository', async () => {

      billingPurchasesRepository.find
        .mockResolvedValue([]);

      await service.findPurchases(
        'tenant',
      );

      expect(
        billingPurchasesRepository.find,
      ).toHaveBeenCalled();
    });

    it('findPurchaseById delegates repository', async () => {

      billingPurchasesRepository.findOne
        .mockResolvedValue({
          id: 'purchase-1',
        });

      const result =
        await service.findPurchaseById(
          'tenant',
          'purchase-1',
        );

      expect(
        result?.id,
      ).toBe(
        'purchase-1',
      );
    });

    it('getPurchaseDetails returns null when purchase missing', async () => {

      billingPurchasesRepository.findOne
        .mockResolvedValue(null);

      const result =
        await service.getPurchaseDetails(
          'tenant',
          'missing',
        );

      expect(result)
        .toBeNull();
    });

    it('getPurchaseDetails returns purchase details', async () => {

      billingPurchasesRepository.findOne
        .mockResolvedValue({
          billingProductId: 'bp1',
          membershipProductId: 'mp1',
          activationStatus: 'ACTIVE',
          fulfillmentStatus: 'DONE',
        });

      billingProductsRepository.findOne
        .mockResolvedValue({
          id: 'bp1',
        });

      membershipProductsRepository.findOne
        .mockResolvedValue({
          id: 'mp1',
        });

      const result =
        await service.getPurchaseDetails(
          'tenant',
          'purchase',
        );

      expect(
        result?.billingProduct,
      ).toBeDefined();

      expect(
        result?.membershipProduct,
      ).toBeDefined();
    });
  },
);
