import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
  LessThanOrEqual,
  MoreThan,
} from 'typeorm';

import {
  Membership,
} from '../memberships/entities/membership.entity.js';

import {
  Tenant,
} from '../tenants/entities/tenant.entity.js';

import {
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/enums/notification-type.enum.js';

import {
  ReminderJobResult,
} from './interfaces/reminder-job-result.interface.js';

import { loggableError } from '../common/safe-logging.js';

@Injectable()
export class RemindersService {

  constructor(

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      Tenant,
    )
    private readonly tenantsRepository:
      Repository<Tenant>,

    private readonly notificationsService:
      NotificationsService,
  ) {}

  async processExpiringMemberships(
    tenantId: string,
  ) {

    const limit =
      new Date();

    limit.setDate(
      limit.getDate() + 7,
    );

    const memberships =
      await this.membershipsRepository.find({
        where: {
          tenantId,

          expiresAt:
            LessThanOrEqual(
              limit,
            ),
        },
      });

    for (
      const membership
      of memberships
    ) {

      await this.notificationsService
        .createNotification(

          tenantId,

          membership.userId,

          NotificationType
            .MEMBERSHIP_EXPIRING,

          'Membership Expiring',

          'Your membership expires within 7 days.',
        );
    }

    return memberships.length;
  }

  async processLowCredits(
    tenantId: string,
  ) {

    const memberships =
      await this.membershipsRepository.find({
        where: {
          tenantId,

          remainingCredits:
            LessThanOrEqual(3),

          expiresAt:
            MoreThan(
              new Date(),
            ),
        },
      });

    for (
      const membership
      of memberships
    ) {

      await this.notificationsService
        .createNotification(

          tenantId,

          membership.userId,

          NotificationType
            .LOW_CREDITS,

          'Credits Running Low',

          'Your membership has 3 or fewer credits remaining.',
        );
    }

    return memberships.length;
  }


  




  async processExpiringMembershipsForAllTenants() {

    const started =
      Date.now();

    const result: ReminderJobResult = {

      processed: 0,

      failed: 0,

      notificationsCreated: 0,

      durationMs: 0,

      errors: [],
    };

    const tenants =
      await this.tenantsRepository.find();

    for (
      const tenant
      of tenants
    ) {

      try {

        result.processed++;

        const created =
          await this
            .processExpiringMemberships(
              tenant.id,
            );

        result.notificationsCreated +=
          created;

      } catch (error) {

        result.failed++;

        result.errors.push({
          tenantId:
            tenant.id,

          message:
            error instanceof Error
            ? error.message
            : 'Unknown error',
        });

        console.error(
          '[Reminder][Membership]',
          tenant.id,
          loggableError(error),
        );
      }
    }

    result.durationMs =
      Date.now() - started;

    return result;
  }

  async processLowCreditsForAllTenants() {

    const started =
      Date.now();

    const result: ReminderJobResult = {

      processed: 0,

      failed: 0,

      notificationsCreated: 0,

      durationMs: 0,

      errors: [],
    };

    const tenants =
      await this.tenantsRepository.find();

    for (
      const tenant
      of tenants
    ) {

      try {

        result.processed++;

        const created =
          await this
            .processLowCredits(
              tenant.id,
            );

        result.notificationsCreated +=
          created;

      } catch (error) {

        result.failed++;

        result.errors.push({
          tenantId:
            tenant.id,

          message:
            error instanceof Error
            ? error.message
            : 'Unknown error',
        });

        console.error(
          '[Reminder][Credits]',
          tenant.id,
          loggableError(error),
        );
      }
    }

    result.durationMs =
      Date.now() - started;

    return result;
  }


}
