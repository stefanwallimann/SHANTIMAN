import { describe, expect, it } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants.js';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { RemindersController } from './reminders.controller.js';

describe('RemindersController access', () => {
  it('is restricted to SUPER_ADMIN', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, RemindersController),
    ).toEqual([JwtAuthGuard, RolesGuard]);
    expect(
      Reflect.getMetadata(ROLES_KEY, RemindersController),
    ).toEqual(['SUPER_ADMIN']);
  });
});
