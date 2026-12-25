import { UpdateProfileDto } from './dto/update-profile.dto.js';
import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import { UsersService } from './users.service.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('users.read')
  @Get()
  async findAll(@Req() req: { user: { tenantId: string | null } }) {
    return this.usersService.findAll(req.user.tenantId);
  }


  @UseGuards(
    JwtAuthGuard,
  )
  @Get('me')
  async me(
    @Req() req: any,
  ) {
    return this.usersService.findById(
      req.user.userId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async updateMe(
    @Req() req: { user?: { userId?: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    const userId = req.user?.userId;
    if (!userId) throw new UnauthorizedException();
    return this.usersService.updateMyProfile(userId, dto);
  }
}
