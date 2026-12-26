import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.service.js';

import { JwtStrategy } from './strategies/jwt.strategy.js';

import { RolesGuard } from './guards/roles.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';

import { UsersModule } from '../users/users.module.js';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';

import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { TenantRoleResolverService } from './tenant-role-resolver.service.js';

@Module({
  imports: [
    UsersModule,

    PassportModule,

    TypeOrmModule.forFeature([
      TenantUser,
      TenantUserRole,
      Role,
      User,
      Tenant,
    ]),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');

        if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
          throw new Error(
            'JWT_SECRET missing or too short',
          );
        }

        return {
          secret,
          signOptions: {
            expiresIn: '1h',
          },
        };
      },
    }),
  ],

  providers: [
    AuthService,
    LoginLimiter,
    TenantRoleResolverService,

    JwtStrategy,

    RolesGuard,
    PermissionsGuard,
  ],

  exports: [AuthService, TenantRoleResolverService],

  controllers: [
    AuthController,
  ],
})
export class AuthModule {}
