import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { AccountController } from './account.controller.js';
import { StudioMembersController } from './studio-members.controller.js';
import { StudioMembersService } from './studio-members.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AccountController, StudioMembersController],
  providers: [StudioMembersService],
})
export class StudioMembersModule {}
