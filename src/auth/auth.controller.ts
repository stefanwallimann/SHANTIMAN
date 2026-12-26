import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import type { Session } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { SelectStudioDto } from './dto/select-studio.dto.js';

import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

import { Roles } from './decorators/roles.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('login')
  async login(
    @Body() loginDto: LoginDto,
  ) {
    return this.authService.login(
      loginDto.email,
      loginDto.password,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('studios')
  async getStudios(@Req() req: { user: Session }) {
    const studios = await this.authService.findStudios(req.user.userId);
    return studios.map(({ permissions: _permissions, ...studio }) => studio);
  }

  @UseGuards(JwtAuthGuard)
  @Post('studio')
  selectStudio(
    @Req() req: { user: Session },
    @Body() dto: SelectStudioDto,
  ) {
    return this.authService.selectStudio(req.user, dto.tenantId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Req() req: any) {
    return req.user;
  }

  @UseGuards(
    JwtAuthGuard,
    RolesGuard,
  )
  @Roles('SUPER_ADMIN')
  @Get('admin')
  getAdminArea() {
    return {
      message: 'Welcome SUPER_ADMIN',
    };
  }
}
