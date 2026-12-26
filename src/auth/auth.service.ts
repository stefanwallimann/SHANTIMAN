import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';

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

export interface StudioAccess {
  tenantId: string;
  name: string;
  city: string | null;
  isActive: boolean;
  waitingForApproval: boolean;
  roles: string[];
  permissions: string[];
}

/** `req.user` as built by JwtStrategy. */
export interface Session {
  userId: string;
  email: string;
  roles: string[];
  exp: number;
}

/** Signed in without a studio: only the own account is accessible. */
const ACCOUNT_ONLY = { tenantId: null, roles: [], permissions: [] };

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

    if (isSuperAdmin) {
      const platformRole = globalRoles.find(
        role => role.name === 'SUPER_ADMIN',
      );

      return this.issueToken(user, {
        tenantId: null,
        roles: ['SUPER_ADMIN'],
        permissions: [
          ...new Set(
            platformRole?.permissions?.map(
              permission => permission.name,
            ) ?? [],
          ),
        ],
      });
    }

    // With no studio or several, the user starts without a studio.
    const studios = await this.findStudios(user.id);
    return this.issueToken(
      user,
      studios.length === 1 ? studios[0] : ACCOUNT_ONLY,
    );
  }

  /** Studios the user may enter, with the rights they have there. */
  async findStudios(userId: string): Promise<StudioAccess[]> {
    const memberships = await this.tenantUsersRepository.find({
      where: { userId, status: 'ACTIVE' },
    });
    const studios: StudioAccess[] = [];

    for (const { tenantId } of memberships) {
      const tenant = await this.tenantsRepository.findOne({
        where: { id: tenantId },
      });
      if (!tenant) continue;

      const { roles, permissions } =
        await this.tenantRoleResolver.resolve(tenantId, userId);
      if (roles.length === 0) continue;

      studios.push({
        tenantId,
        name: tenant.name,
        city: tenant.city ?? null,
        isActive: tenant.isActive,
        waitingForApproval:
          tenant.onboardingStatus === 'WAITING_FOR_APPROVAL',
        roles,
        permissions,
      });
    }

    return studios.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /** Changes the studio of a session, which still ends at the same time. */
  async selectStudio(session: Session, tenantId: string) {
    const studio = session.roles.includes('SUPER_ADMIN')
      ? undefined
      : (await this.findStudios(session.userId))
        .find(access => access.tenantId === tenantId);

    if (!studio) {
      throw new ForbiddenException('No access to this studio');
    }

    return this.replaceSession(session, studio);
  }

  /** Session without a studio, for a user who has just left theirs. */
  async leaveStudio(session: Session) {
    return this.replaceSession(session, ACCOUNT_ONLY);
  }

  private async replaceSession(
    session: Session,
    access: Parameters<AuthService['issueToken']>[1],
  ) {
    const expiresIn = session.exp - Math.floor(Date.now() / 1000);
    if (!(expiresIn > 0)) {
      throw new UnauthorizedException('Session expired');
    }

    return this.issueToken(
      { id: session.userId, email: session.email }, access, expiresIn,
    );
  }

  private async issueToken(
    user: { id: string; email: string },
    access: Pick<StudioAccess, 'roles' | 'permissions'> &
      { tenantId: string | null },
    expiresIn?: number,
  ) {
    const payload = {
      sub: user.id,
      email: user.email,
      tenantId: access.tenantId,
      roles: access.roles,
      permissions: access.permissions,
    };

    return {
      accessToken: expiresIn === undefined
        ? await this.jwtService.signAsync(payload)
        : await this.jwtService.signAsync(payload, { expiresIn }),
    };
  }
}
