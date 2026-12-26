import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';

import { TenantRegistrationLimiter } from '../tenant-registration/tenant-registration-limiter.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { RegistrationService } from './registration.service.js';

/** Public: anyone may create an account, which belongs to no studio. */
@Controller('registration')
export class RegistrationController {
  constructor(
    private readonly service: RegistrationService,
    private readonly limiter: TenantRegistrationLimiter,
  ) {}

  @Post()
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    this.limiter.consume(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    return this.service.register(dto);
  }
}
