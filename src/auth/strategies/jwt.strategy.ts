import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PassportStrategy }
  from '@nestjs/passport';

import {
  ExtractJwt,
  Strategy,
} from 'passport-jwt';

@Injectable()
export class JwtStrategy
  extends PassportStrategy(Strategy)
{
  constructor(config: ConfigService) {
    const secret = config.get<string>('JWT_SECRET');

    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new Error(
        'JWT_SECRET missing or too short',
      );
    }

    super({
      jwtFromRequest:
        ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey: secret,
    });
  }

  async validate(
    payload: any,
  ) {
    return {
      userId: payload.sub,

      email: payload.email,

      tenantId: payload.tenantId,

      roles: payload.roles,

      permissions:
        payload.permissions,
    };
  }
}
