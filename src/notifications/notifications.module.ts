import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Notification,
} from './entities/notification.entity.js';

import {
  NotificationsService,
} from './notifications.service.js';

import {
  MyNotificationsController,
  NotificationsController,
} from './notifications.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Notification,
    ]),
  ],

  controllers: [
    MyNotificationsController,
    NotificationsController,
  ],

  providers: [
    NotificationsService,
  ],

  exports: [
    NotificationsService,
  ],
})
export class NotificationsModule {}
