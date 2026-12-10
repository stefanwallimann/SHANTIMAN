#!/bin/bash

cat > src/waitlists/waitlists.service.ts <<'TS'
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
  Waitlist,
} from './entities/waitlist.entity.js';

@Injectable()
export class WaitlistsService {

  constructor(
    @InjectRepository(
      Waitlist,
    )
    private readonly repository:
      Repository<Waitlist>,
  ) {}

  async findBySession(
    sessionId: string,
    tenantId: string,
  ) {
    return this.repository.find({
      where: {
        sessionId,
        tenantId,
      },

      order: {
        position: 'ASC',
      },
    });
  }
}
TS

echo "✅ WaitlistsService created"
