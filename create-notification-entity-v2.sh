#!/bin/bash

mkdir -p src/notifications/entities

cat > src/notifications/entities/notification.entity.ts <<'TS'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

import {
  NotificationStatus,
} from '../enums/notification-status.enum.js';

import {
  NotificationType,
} from '../enums/notification-type.enum.js';

@Entity('notifications')

@Index([
  'tenantId',
  'userId',
])

@Index([
  'tenantId',
  'status',
])

export class Notification {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    type: 'enum',
    enum:
      NotificationType,
  })
  type!: NotificationType;

  @Column()
  title!: string;

  @Column({
    type: 'text',
  })
  message!: string;

  @Column({
    type: 'enum',

    enum:
      NotificationStatus,

    default:
      NotificationStatus.PENDING,
  })
  status!: NotificationStatus;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @Column({
    name: 'sent_at',
    nullable: true,
    type: 'timestamp',
  })
  sentAt?: Date;
}
TS

echo "✅ Notification entity v2 created"
