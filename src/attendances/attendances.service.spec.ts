import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BadRequestException,
} from '@nestjs/common';

import {
  AttendancesService,
} from './attendances.service.js';

import {
  AttendanceStatus,
} from './enums/attendance-status.enum.js';

import {
  MembershipStatus,
} from '../memberships/enums/membership-status.enum.js';

import {
  MembershipProductType,
} from '../memberships/enums/membership-product-type.enum.js';

describe(
  'AttendancesService Credit Consumption',
  () => {

    let service: AttendancesService;

    let attendancesRepository: any;
    let membershipsRepository: any;
    let productsRepository: any;
    let transactionsRepository: any;

    beforeEach(() => {

      attendancesRepository = {
        findOne: vi.fn(),
        save: vi.fn(),
      };

      membershipsRepository = {
        findOne: vi.fn(),
        save: vi.fn(),
      };

      productsRepository = {
        findOne: vi.fn(),
      };

      transactionsRepository = {
        create: vi.fn(v => v),
        save: vi.fn(),
      };

      service =
        new AttendancesService(
          attendancesRepository,
          {},
          membershipsRepository,
          productsRepository,
          transactionsRepository,
          {},
          {},
          {},
        );
    });

    it(
      'rejects inactive membership',
      async () => {

        attendancesRepository.findOne
          .mockResolvedValue({
            id: 'attendance-1',
            membershipId: 'membership-1',
            status:
              AttendanceStatus.CHECKED_IN,
          });

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-1',
            status:
              MembershipStatus.CANCELLED,
          });

        await expect(
          service.complete(
            'attendance-1',
            'tenant-1',
          ),
        ).rejects.toThrow(
          'Membership not active',
        );
      },
    );

    it(
      'rejects expired membership',
      async () => {

        attendancesRepository.findOne
          .mockResolvedValue({
            id: 'attendance-1',
            membershipId: 'membership-1',
            status:
              AttendanceStatus.CHECKED_IN,
          });

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-1',
            status:
              MembershipStatus.ACTIVE,
            expiresAt:
              new Date(
                '2020-01-01',
              ),
          });

        await expect(
          service.complete(
            'attendance-1',
            'tenant-1',
          ),
        ).rejects.toThrow(
          'Membership expired',
        );
      },
    );

    it(
      'rejects when no credits remain',
      async () => {

        attendancesRepository.findOne
          .mockResolvedValue({
            id: 'attendance-1',
            membershipId: 'membership-1',
            status:
              AttendanceStatus.CHECKED_IN,
          });

        membershipsRepository.findOne
          .mockResolvedValue({
            id: 'membership-1',
            membershipProductId:
              'product-1',
            status:
              MembershipStatus.ACTIVE,
            remainingCredits: 0,
          });

        productsRepository.findOne
          .mockResolvedValue({
            type:
              MembershipProductType.CREDIT_PACK,
          });

        await expect(
          service.complete(
            'attendance-1',
            'tenant-1',
          ),
        ).rejects.toThrow(
          'No credits remaining',
        );
      },
    );

    it(
      'consumes one credit',
      async () => {

        const membership = {
          id: 'membership-1',
          membershipProductId:
            'product-1',
          status:
            MembershipStatus.ACTIVE,
          remainingCredits: 10,
        };

        const attendance = {
          id: 'attendance-1',
          membershipId:
            'membership-1',
          status:
            AttendanceStatus.CHECKED_IN,
        };

        attendancesRepository.findOne
          .mockResolvedValue(
            attendance,
          );

        membershipsRepository.findOne
          .mockResolvedValue(
            membership,
          );

        productsRepository.findOne
          .mockResolvedValue({
            type:
              MembershipProductType.CREDIT_PACK,
          });

        attendancesRepository.save
          .mockImplementation(
            v => v,
          );

        await service.complete(
          'attendance-1',
          'tenant-1',
        );

        expect(
          membership.remainingCredits,
        ).toBe(9);
      },
    );

    it(
      'creates credit transaction',
      async () => {

        const membership = {
          id: 'membership-1',
          membershipProductId:
            'product-1',
          status:
            MembershipStatus.ACTIVE,
          remainingCredits: 5,
        };

        attendancesRepository.findOne
          .mockResolvedValue({
            id: 'attendance-1',
            membershipId:
              'membership-1',
            status:
              AttendanceStatus.CHECKED_IN,
          });

        membershipsRepository.findOne
          .mockResolvedValue(
            membership,
          );

        productsRepository.findOne
          .mockResolvedValue({
            type:
              MembershipProductType.CREDIT_PACK,
          });

        attendancesRepository.save
          .mockImplementation(
            v => v,
          );

        await service.complete(
          'attendance-1',
          'tenant-1',
        );

        expect(
          transactionsRepository.save,
        ).toHaveBeenCalled();
      },
    );
  },
);
