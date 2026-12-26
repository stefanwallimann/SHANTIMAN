import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';

import { User } from '../../users/entities/user.entity.js';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { TenantUser } from '../../tenants/entities/tenant-user.entity.js';
import { hasSelfService } from '../../tenants/self-service.js';
import { TenantRoleResolverService }
  from '../tenant-role-resolver.service.js';

interface JwtPayload {
  sub: string;
  tenantId: string | null;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,

    @InjectRepository(User)
    private readonly users: Repository<User>,

    @InjectRepository(Tenant)
    private readonly tenants: Repository<Tenant>,

    @InjectRepository(TenantUser)
    private readonly memberships: Repository<TenantUser>,

    private readonly roleResolver: TenantRoleResolverService,
  ) {
    const secret = config.get<string>('JWT_SECRET');

    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new Error('JWT_SECRET missing or too short');
    }

    super({
      jwtFromRequest:
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload) {
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      (
        payload.tenantId !== null &&
        (
          typeof payload.tenantId !== 'string' ||
          !payload.tenantId
        )
      )
    ) {
      throw new UnauthorizedException(
        'Invalid token context',
      );
    }

    const user = await this.users.findOne({
      where: {
        id: payload.sub,
        isActive: true,
      },
      relations: {
        roles: {
          permissions: true,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException(
        'User inactive or missing',
      );
    }

    const platformRole = user.roles?.find(
      role => role.name === 'SUPER_ADMIN',
    );

    if (payload.tenantId === null) {
      // Signed in without a studio: no rights beyond the own account.
      if (!platformRole) {
        return {
          userId: user.id,
          email: user.email,
          tenantId: null,
          roles: [],
          permissions: [],
          exp: payload.exp,
        };
      }

      return {
        userId: user.id,
        email: user.email,
        tenantId: null,
        roles: ['SUPER_ADMIN'],
        permissions: [
          ...new Set(
            platformRole.permissions?.map(
              permission => permission.name,
            ) ?? [],
          ),
        ],
        exp: payload.exp,
      };
    }

    if (platformRole) {
      throw new UnauthorizedException(
        'Invalid platform tenant context',
      );
    }

    const tenant = await this.tenants.findOne({
      where: {
        id: payload.tenantId,
      },
    });

    if (!tenant) {
      throw new UnauthorizedException(
        'Tenant missing',
      );
    }

    const membership = await this.memberships.findOne({
      where: {
        tenantId: tenant.id,
        userId: user.id,
        status: 'ACTIVE',
      },
    });

    if (!membership) {
      throw new UnauthorizedException(
        'Tenant membership missing',
      );
    }

    const resolved = await this.roleResolver.resolve(
      tenant.id,
      user.id,
    );

    if (resolved.roles.length === 0) {
      throw new UnauthorizedException(
        tenant.isActive
          ? 'Tenant role missing'
          : 'Tenant inactive',
      );
    }

    return {
      userId: user.id,
      email: user.email,
      tenantId: tenant.id,
      tenantActive: tenant.isActive,
      // For the UI only; the resolved roles already take it into account.
      selfService: await hasSelfService(this.tenants, tenant.id),
      roles: resolved.roles,
      permissions: resolved.permissions,
      exp: payload.exp,
    };
  }
}
