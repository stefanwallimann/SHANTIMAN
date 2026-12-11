#!/bin/bash

mkdir -p src/reminders

cat > src/reminders/reminders.service.ts <<'TS'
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
  NotificationsService,
} from '../notifications/notifications.service.js';

import {
  NotificationType,
} from '../notifications/enums/notification-type.enum.js';

@Injectable()
export class RemindersService {

  constructor(

    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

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
}
TS

echo "✅ RemindersService created"
