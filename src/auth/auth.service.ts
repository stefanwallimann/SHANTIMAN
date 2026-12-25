import { Injectable, ForbiddenException } from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { JwtService } from '@nestjs/jwt';

import { InjectRepository }
  from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { UsersService }
  from '../users/users.service.js';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';
import { Tenant }
  from '../tenants/entities/tenant.entity.js';

import { LoginLimiter } from './login-limiter.service.js';
import { TenantRoleResolverService } from './tenant-role-resolver.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService:
      UsersService,

    private readonly jwtService:
      JwtService,

    @InjectRepository(TenantUser)
    private readonly tenantUsersRepository:
      Repository<TenantUser>,

    private readonly tenantRoleResolver:
      TenantRoleResolverService,

    @InjectRepository(Tenant)
    private readonly tenantsRepository:
      Repository<Tenant>,

    private readonly loginLimiter:
      LoginLimiter,
  ) {}

  async login(
    email: string,
    password: string,
  ) {
    this.loginLimiter.consume(email);

    const user =
      await this.usersService.findByEmail(
        email,
      );

    if (!user) {
      this.loginLimiter.fail(email);
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const validPassword =
      await bcrypt.compare(
        password,
        user.passwordHash,
      );

    if (!validPassword) {
      this.loginLimiter.fail(email);
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    this.loginLimiter.clear(email);

    if (user.isActive !== true) {
      throw new ForbiddenException(
        'User inactive',
      );
    }

    const globalRoles = user.roles ?? [];

    const isSuperAdmin = globalRoles.some(
      role => role.name === 'SUPER_ADMIN',
    );

    let tenantId: string | null = null;
    let roles: string[] = [];
    let permissions: string[] = [];

    if (isSuperAdmin) {
      roles = ['SUPER_ADMIN'];

      const platformRole = globalRoles.find(
        role => role.name === 'SUPER_ADMIN',
      );

      permissions = [
        ...new Set(
          platformRole?.permissions?.map(
            permission => permission.name,
          ) ?? [],
        ),
      ];

    } else {
      const memberships =
        await this.tenantUsersRepository.find({
          where: {
            userId: user.id,
          },
        });

      const tenantIds = [
        ...new Set(
          memberships.map(
            membership => membership.tenantId,
          ),
        ),
      ];

      if (tenantIds.length !== 1) {
        throw new ForbiddenException(
          'Tenant selection required or membership missing',
        );
      }

      tenantId = tenantIds[0];

      const tenant =
        await this.tenantsRepository.findOne({
          where: {
            id: tenantId,
          },
        });

      if (!tenant) {
        throw new ForbiddenException(
          'Tenant missing',
        );
      }

      const resolved =
        await this.tenantRoleResolver.resolve(
          tenantId,
          user.id,
        );

      if (resolved.roles.length === 0) {
        throw new ForbiddenException(
          tenant.isActive
            ? 'No tenant role assigned'
            : 'Tenant inactive',
        );
      }

      roles = resolved.roles;
      permissions = resolved.permissions;
    }

    const payload = {
      sub: user.id,
      email: user.email,
      tenantId,
      roles,
      permissions,
    };

    const accessToken =
      await this.jwtService.signAsync(
        payload,
      );

    return {
      accessToken,
    };
  }
}
