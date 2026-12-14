import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  MembershipsService,
} from './memberships.service.js';

describe(
  'Membership Ledger',
  () => {

    let service:
      MembershipsService;

    let membershipsRepository: any;
    let productsRepository: any;
    let transactionsRepository: any;

    beforeEach(() => {

      membershipsRepository = {
        findOne: vi.fn(),
        save: vi.fn(),
        find: vi.fn(),
      };

      productsRepository = {};

      transactionsRepository = {
        find: vi.fn(),
        save: vi.fn(),
        create: vi.fn(),
      };

      service =
        new MembershipsService(
          membershipsRepository,
          productsRepository,
          transactionsRepository,
        );
    });

    it(
      'rebuilds balance from ledger',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-1',
            remainingCredits: 0,
          });

        transactionsRepository.find
          .mockResolvedValue([
            { creditsChange: 10 },
            { creditsChange: -1 },
            { creditsChange: -1 },
            { creditsChange: 5 },
          ]);

        const result =
          await service.rebuildMembershipBalance(
            'membership-1',
            'tenant-1',
          );

        expect(
          result.balance,
        ).toBe(13);

        expect(
          membershipsRepository.save,
        ).toHaveBeenCalled();
      },
    );

    it(
      'returns zero for empty ledger',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-2',
            remainingCredits: 0,
          });

        transactionsRepository.find
          .mockResolvedValue([]);

        const result =
          await service.rebuildMembershipBalance(
            'membership-2',
            'tenant-1',
          );

        expect(
          result.balance,
        ).toBe(0);
      },
    );

    it(
      'handles negative adjustments',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-3',
            remainingCredits: 0,
          });

        transactionsRepository.find
          .mockResolvedValue([
            { creditsChange: 10 },
            { creditsChange: -3 },
          ]);

        const result =
          await service.rebuildMembershipBalance(
            'membership-3',
            'tenant-1',
          );

        expect(
          result.balance,
        ).toBe(7);
      },
    );

    it(
      'adjusts credits positively',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-1',
          });

        transactionsRepository.create
          .mockImplementation(
            v => v,
          );

        transactionsRepository.save
          .mockResolvedValue(
            {},
          );

        membershipsRepository.save
          .mockResolvedValue(
            {},
          );

        transactionsRepository.find
          .mockResolvedValue([
            {
              creditsChange: 10,
            },
            {
              creditsChange: 5,
            },
          ]);

        const result =
          await service.adjustCredits(
            'membership-1',
            'tenant-1',
            5,
            'Bonus',
          );

        expect(
          result.balance,
        ).toBe(15);
      },
    );

    it(
      'adjusts credits negatively',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-2',
          });

        transactionsRepository.create
          .mockImplementation(
            v => v,
          );

        transactionsRepository.save
          .mockResolvedValue(
            {},
          );

        membershipsRepository.save
          .mockResolvedValue(
            {},
          );

        transactionsRepository.find
          .mockResolvedValue([
            {
              creditsChange: 10,
            },
            {
              creditsChange: -3,
            },
          ]);

        const result =
          await service.adjustCredits(
            'membership-2',
            'tenant-1',
            -3,
            'Correction',
          );

        expect(
          result.balance,
        ).toBe(7);
      },
    );

    it(
      'creates adjustment transaction',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-3',
          });

        transactionsRepository.create
          .mockImplementation(
            v => v,
          );

        transactionsRepository.save
          .mockResolvedValue(
            {},
          );

        membershipsRepository.save
          .mockResolvedValue(
            {},
          );

        transactionsRepository.find
          .mockResolvedValue([]);

        await service.adjustCredits(
          'membership-3',
          'tenant-1',
          1,
          'Manual',
        );

        expect(
          transactionsRepository.save,
        ).toHaveBeenCalled();
      },
    );


  },
);
