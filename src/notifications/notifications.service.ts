import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  Notification,
} from './entities/notification.entity.js';

import {
  NotificationType,
} from './enums/notification-type.enum.js';

@Injectable()
export class NotificationsService {

  constructor(
    @InjectRepository(
      Notification,
    )
    private readonly repository:
      Repository<Notification>,
  ) {}

  async createNotification(
    tenantId: string,
    userId: string,

    type: NotificationType,

    title: string,

    message: string,
  ) {
    const notification =
      this.repository.create({

        tenantId,

        userId,

        type,

        title,

        message,
      });

    return this.repository.save(
      notification,
    );
  }

  async findForUser(
    tenantId: string,
    userId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt:
          'DESC',
      },
    });
  }

  async markSent(
    id: string,
    tenantId: string,
  ) {

    const notification =
      await this.repository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!notification) {
      return null;
    }

    notification.status =
      'SENT' as never;

    notification.sentAt =
      new Date();

    return this.repository.save(
      notification,
    );
  }


  async markRead(
    id: string,
    tenantId: string,
  ) {

    const notification =
      await this.repository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!notification) {
      return null;
    }

    notification.status =
      'READ' as never;

    return this.repository.save(
      notification,
    );
  }


}
