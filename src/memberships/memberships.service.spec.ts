import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import {
  MembershipsService,
} from './memberships.service.js';

import {
  MembershipProductType,
} from './enums/membership-product-type.enum.js';

describe(
  'MembershipsService',
  () => {

    let service: MembershipsService;

    let membershipsRepository: any;
    let productsRepository: any;
    let transactionsRepository: any;

    beforeEach(() => {

      membershipsRepository = {
        find: vi.fn(),
        findOne: vi.fn(),
        save: vi.fn(v => v),
        create: vi.fn(v => v),
        manager: {
          query: vi.fn().mockResolvedValue([{}]),
        },
      };

      productsRepository = {
        findOne: vi.fn(),
      };

      transactionsRepository = {
        find: vi.fn(),
        save: vi.fn(v => v),
        create: vi.fn(v => v),
      };

      service =
        new MembershipsService(
          membershipsRepository,
          productsRepository,
          transactionsRepository,
        );
    });

    it(
      'findTransactions throws when membership missing',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue(null);

        await expect(
          service.findTransactions(
            'm1',
            't1',
          ),
        ).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it(
      'rebuildMembershipBalance throws when missing',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue(null);

        await expect(
          service.rebuildMembershipBalance(
            'm1',
            't1',
          ),
        ).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it(
      'rebuildMembershipBalance calculates balance',
      async () => {

        const membership = {
          id: 'm1',
          remainingCredits: 0,
        };

        membershipsRepository.findOne
          .mockResolvedValue(
            membership,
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
          await service
            .rebuildMembershipBalance(
              'm1',
              't1',
            );

        expect(
          result.balance,
        ).toBe(7);
      },
    );

    it(
      'rebuildAllMembershipBalances processes all memberships',
      async () => {

        membershipsRepository.find
          .mockResolvedValue([
            { id: 'a' },
            { id: 'b' },
          ]);

        vi.spyOn(
          service,
          'rebuildMembershipBalance',
        ).mockResolvedValue({
          balance: 0,
        } as any);

        const result =
          await service
            .rebuildAllMembershipBalances(
              't1',
            );

        expect(
          result.length,
        ).toBe(2);
      },
    );

    it(
      'adjustCredits throws when missing',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue(null);

        await expect(
          service.adjustCredits(
            'm1',
            't1',
            5,
            'test',
          ),
        ).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it(
      'adjustCredits stores transaction',
      async () => {

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'm1',
          });

        vi.spyOn(
          service,
          'rebuildMembershipBalance',
        ).mockResolvedValue({
          balance: 25,
        } as any);

        const result =
          await service.adjustCredits(
            'm1',
            't1',
            5,
            'manual',
          );

        expect(
          transactionsRepository.save,
        ).toHaveBeenCalled();

        expect(
          result.balance,
        ).toBe(25);
      },
    );

    it(
      'create throws when product missing',
      async () => {

        productsRepository.findOne
          .mockResolvedValue(null);

        await expect(
          service.create(
            {
              membershipProductId:
                'missing',
            } as any,
            'tenant',
          ),
        ).rejects.toThrow(
          NotFoundException,
        );
      },
    );

    it(
      'create rejects users without an active studio membership',
      async () => {

        productsRepository.findOne
          .mockResolvedValue({
            id: 'p1',
            type: MembershipProductType.CREDIT_PACK,
          });

        membershipsRepository.manager.query
          .mockResolvedValue([]);

        await expect(
          service.create(
            {
              userId: 'u1',
              membershipProductId: 'p1',
              startsAt: '2026-01-01',
            } as any,
            'tenant',
          ),
        ).rejects.toThrow(
          BadRequestException,
        );

        const [sql, params] =
          membershipsRepository.manager.query.mock.calls[0];
        expect(sql).toContain(`status = 'ACTIVE'`);
        expect(params).toEqual(['tenant', 'u1']);
        expect(membershipsRepository.save).not.toHaveBeenCalled();
        expect(transactionsRepository.save).not.toHaveBeenCalled();
      },
    );

    it(
      'create creates credit pack membership',
      async () => {

        productsRepository.findOne
          .mockResolvedValue({
            id: 'p1',

            type:
              MembershipProductType.CREDIT_PACK,

            credits: 20,

            validityDays: 30,
          });

        membershipsRepository.save
          .mockResolvedValue({
            id: 'm1',
          });

        await service.create(
          {
            userId: 'u1',
            membershipProductId:
              'p1',
            startsAt:
              '2026-01-01',
          } as any,
          'tenant',
        );

        expect(
          transactionsRepository.save,
        ).toHaveBeenCalled();
      },
    );


    it(
      'findByUser returns memberships',
      async () => {

        membershipsRepository.find
          .mockResolvedValue([
            {
              id: 'm1',
            },
          ]);

        const result =
          await service.findByUser(
            'tenant-1',
            'user-1',
          );

        expect(
          membershipsRepository.find,
        ).toHaveBeenCalled();

        expect(
          result.length,
        ).toBe(1);
      },
    );

    it(
      'create creates period membership',
      async () => {

        productsRepository.findOne
          .mockResolvedValue({
            id: 'p1',

            type:
              MembershipProductType
                .PERIOD_MEMBERSHIP,
          });

        membershipsRepository.save
          .mockResolvedValue({
            id: 'm1',
          });

        const result =
          await service.create(
            {
              userId: 'u1',
              membershipProductId:
                'p1',
              startsAt:
                '2026-01-01',
            } as any,
            'tenant',
          );

        expect(
          result.id,
        ).toBe('m1');
      },
    );
  },
);
