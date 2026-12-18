import { Body, Controller, Get, Headers, Post, Req, ValidationPipe } from '@nestjs/common';
import type { Request } from 'express';
import { TenantRegistrationLimiter } from './tenant-registration-limiter.service.js';
import { TenantRegistrationService } from './tenant-registration.service.js';
import { CompleteTenantRegistrationDto } from './dto/complete-tenant-registration.dto.js';
import { ValidateTenantInvitationDto } from './dto/validate-tenant-invitation.dto.js';

// No token in URL, access log or response. Validate the token in an HTTP header.
@Controller('tenant-registration')
export class TenantRegistrationController {
  private readonly pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  constructor(
    private readonly service: TenantRegistrationService,
    private readonly limiter: TenantRegistrationLimiter,
  ) {}

  @Get('validate')
  async validate(@Headers('x-invitation-token') token: string | undefined, @Req() req: Request) {
    this.limiter.consume(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    const dto = await this.pipe.transform({ token }, { type: 'body', metatype: ValidateTenantInvitationDto });
    return this.service.validate(dto);
  }

  @Post('complete')
  async complete(@Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })) dto: CompleteTenantRegistrationDto, @Req() req: Request) {
    this.limiter.consume(req.ip ?? req.socket.remoteAddress ?? 'unknown');
    return this.service.complete(dto);
  }
}
