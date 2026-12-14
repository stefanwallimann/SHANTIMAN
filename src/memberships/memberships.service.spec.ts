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
  },
);
