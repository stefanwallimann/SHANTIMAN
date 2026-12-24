import {
  Test,
} from '@nestjs/testing';

import {
  getRepositoryToken,
} from '@nestjs/typeorm';

import {
  GdprService,
} from './gdpr.service.js';

import {
  User,
} from '../users/entities/user.entity.js';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  Booking,
} from '../bookings/entities/booking.entity.js';

import {
  Attendance,
} from '../attendances/entities/attendance.entity.js';

import {
  Notification,
} from '../notifications/entities/notification.entity.js';

import {
  AuditLog,
} from '../audit/entities/audit-log.entity.js';

import {
  UsersService,
} from '../users/users.service.js';

import {
  AuditService,
} from '../audit/audit.service.js';

describe(
  'GdprService',
  () => {

    let service:
      GdprService;

    beforeEach(
      async () => {

        const module =
          await Test.createTestingModule({
            providers: [

              GdprService,

              {
                provide:
                  getRepositoryToken(User),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(Membership),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(Booking),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    Attendance,
                  ),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    Notification,
                  ),
                useValue: {},
              },

              {
                provide:
                  getRepositoryToken(
                    AuditLog,
                  ),
                useValue: {},
              },

              {
                provide:
                  UsersService,

                useValue: {
                  softDelete:
                    async () => null,
                },
              },

              {
                provide:
                  AuditService,

                useValue: {
                  log:
                    async () => null,
                },
              },
            ],
          }).compile();

        service =
          module.get(
            GdprService,
          );
      },
    );

    it(
      'should be defined',
      () => {

        expect(service)
          .toBeDefined();
      },
    );
  },
);
