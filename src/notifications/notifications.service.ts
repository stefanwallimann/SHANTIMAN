import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  In,
  Not,
  Repository,
} from 'typeorm';

import {
  Notification,
} from './entities/notification.entity.js';

import {
  findClosedStudios,
} from '../tenants/self-service.js';

import {
  NotificationStatus,
} from './enums/notification-status.enum.js';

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
    const dedupeDays =
      this.getDedupeDays(
        type,
      );

    if (dedupeDays > 0) {

      const since =
        new Date();

      since.setDate(
        since.getDate() -
        dedupeDays,
      );

      const existing =
        await this.repository.findOne({
          where: {
            tenantId,
            userId,
            type,
          },

          order: {
            createdAt:
              'DESC',
          },
        });

      if (
        existing &&
        existing.createdAt >= since
      ) {

        console.log(
          '[Notification][Deduped]',
          type,
          userId,
        );

        return existing;
      }
    }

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

      take: 100,
    });
  }

  /** Members do not see studios without self-service. */
  private async visibleTo(userId: string) {
    const closed = await findClosedStudios(this.repository.manager, userId);
    return closed.length === 0
      ? { userId }
      : { userId, tenantId: Not(In(closed)) };
  }

  /**
   * Own notifications of all studios, also without a membership there.
   * isMember tells whether the user can enter the studio.
   */
  async findMine(userId: string, currentTenantId: string | null) {
    const notifications = await this.repository.find({
      where: await this.visibleTo(userId),
      order: { createdAt: 'DESC' },
      take: 100,
    });
    if (notifications.length === 0) return [];

    const studios: Array<{ id: string; name: string; isMember: boolean }> =
      await this.repository.manager.query(
        `SELECT t.id, t.name, EXISTS (
           SELECT 1 FROM tenant_users tu
           WHERE tu.tenant_id = t.id AND tu.user_id = $1
             AND tu.status = 'ACTIVE'
         ) AS "isMember"
         FROM tenants t WHERE t.id = ANY($2::uuid[])`,
        [userId, [...new Set(notifications.map(({ tenantId }) => tenantId))]],
      );
    const byId = new Map(studios.map(studio => [studio.id, studio]));

    return notifications.map(notification => {
      const studio = byId.get(notification.tenantId);
      return Object.assign({}, notification, {
        studioName: studio?.name ?? null,
        isMember: studio?.isMember ?? false,
        isCurrentStudio: notification.tenantId === currentTenantId,
      });
    });
  }

  async countUnread(userId: string) {
    return this.repository.count({
      where: {
        ...await this.visibleTo(userId),
        status: Not(NotificationStatus.READ),
      },
    });
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repository.update(
      {
        ...await this.visibleTo(userId),
        status: Not(NotificationStatus.READ),
      },
      { status: NotificationStatus.READ },
    );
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


  async markRead(id: string, userId: string) {
    const notification = await this.repository.findOne({
      where: { id, ...await this.visibleTo(userId) },
    });
    if (!notification) return null;

    notification.status = NotificationStatus.READ;
    return this.repository.save(notification);
  }

  private getDedupeDays(
    type: NotificationType,
  ): number {

    switch (type) {

      case NotificationType
        .LOW_CREDITS:
        return 7;

      case NotificationType
        .MEMBERSHIP_EXPIRING:
        return 3;

      default:
        return 0;
    }
  }




  async getStats(
    tenantId: string,
  ) {

    const total =
      await this.repository.count({
        where: { tenantId },
      });

    const pending =
      await this.repository.count({
        where: {
          tenantId,
          status: 'PENDING' as never,
        },
      });

    const processing =
      await this.repository.count({
        where: {
          tenantId,
          status: 'PROCESSING' as never,
        },
      });

    const sent =
      await this.repository.count({
        where: {
          tenantId,
          status: 'SENT' as never,
        },
      });

    const read =
      await this.repository.count({
        where: {
          tenantId,
          status: 'READ' as never,
        },
      });

    const failed =
      await this.repository.count({
        where: {
          tenantId,
          status: 'FAILED' as never,
        },
      });

    return {
      total,
      pending,
      processing,
      sent,
      read,
      failed,
    };
  }

  async getRecent(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
      },

      order: {
        createdAt: 'DESC',
      },

      take: 20,
    });
  }

  async getPending(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
        status: 'PENDING' as never,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async getFailed(
    tenantId: string,
  ) {

    return this.repository.find({
      where: {
        tenantId,
        status: 'FAILED' as never,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async getByType(
    tenantId: string,
  ) {

    const rows =
      await this.repository
        .createQueryBuilder(
          'n',
        )
        .select(
          'n.type',
          'type',
        )
        .addSelect(
          'COUNT(*)',
          'count',
        )
        .where(
          'n.tenantId = :tenantId',
          { tenantId },
        )
        .groupBy(
          'n.type',
        )
        .getRawMany();

    return rows;
  }




  async markProcessing(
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
      'PROCESSING' as never;

    return this.repository.save(
      notification,
    );
  }

  async processPendingNotifications(
    tenantId: string,
  ) {

    const pending =
      await this.repository.find({
        where: {
          tenantId,
          status: 'PENDING' as never,
        },

        order: {
          createdAt: 'ASC',
        },
      });

    let sent = 0;
    let failed = 0;

    for (
      const notification
      of pending
    ) {

      try {

        notification.status =
          'PROCESSING' as never;

        await this.repository.save(
          notification,
        );

        notification.status =
          'SENT' as never;

        notification.sentAt =
          new Date();

        await this.repository.save(
          notification,
        );

        sent++;

      } catch {

        notification.status =
          'FAILED' as never;

        await this.repository.save(
          notification,
        );

        failed++;
      }
    }

    return {
      processed:
        pending.length,
      sent,
      failed,
    };
  }


}
