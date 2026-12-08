import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [
    UsersModule,

    JwtModule.register({
      secret: 'shantiman-secret-key',
      signOptions: {
        expiresIn: '1h',
      },
    }),
  ],

  providers: [AuthService],

  controllers: [AuthController],
})
export class AuthModule {}
