import { Module } from '@nestjs/common';

import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

import { JwtStrategy } from './strategies/jwt.strategy.js';

import { RolesGuard } from './guards/roles.guard.js';
import { PermissionsGuard } from './guards/permissions.guard.js';

import { UsersModule } from '../users/users.module.js';

import { TenantUser }
  from '../tenants/entities/tenant-user.entity.js';

@Module({
  imports: [
    UsersModule,

    PassportModule,

    TypeOrmModule.forFeature([
      TenantUser,
    ]),

    JwtModule.register({
      secret: 'shantiman-secret-key',
      signOptions: {
        expiresIn: '1h',
      },
    }),
  ],

  providers: [
    AuthService,

    JwtStrategy,

    RolesGuard,
    PermissionsGuard,
  ],

  controllers: [
    AuthController,
  ],
})
export class AuthModule {}
