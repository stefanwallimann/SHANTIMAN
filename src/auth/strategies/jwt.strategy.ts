import { Injectable } from '@nestjs/common';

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
  constructor() {
    super({
      jwtFromRequest:
        ExtractJwt.fromAuthHeaderAsBearerToken(),

      ignoreExpiration: false,

      secretOrKey:
        'shantiman-secret-key',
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
