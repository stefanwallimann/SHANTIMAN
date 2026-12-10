#!/bin/bash

mkdir -p src/waitlists/entities
mkdir -p src/waitlists/dto

cat > src/waitlists/waitlists.module.ts <<'TS'
import { Module } from '@nestjs/common';

import {
  TypeOrmModule,
} from '@nestjs/typeorm';

import {
  Waitlist,
} from './entities/waitlist.entity.js';

import {
  WaitlistsController,
} from './waitlists.controller.js';

import {
  WaitlistsService,
} from './waitlists.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Waitlist,
    ]),
  ],

  controllers: [
    WaitlistsController,
  ],

  providers: [
    WaitlistsService,
  ],

  exports: [
    WaitlistsService,
  ],
})
export class WaitlistsModule {}
TS

echo "✅ WaitlistsModule created"
