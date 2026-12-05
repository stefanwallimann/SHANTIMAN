import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { User } from './users/entities/user.entity.js';
import { UserProfile } from './users/entities/user-profile.entity.js';
import { Address } from './users/entities/address.entity.js';
import { UserSecurity } from './auth/entities/user-security.entity.js';
import { Role } from './roles/entities/role.entity.js';
import { Permission } from './permissions/entities/permission.entity.js';
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: 'postgres',
      port: 5432,
      username: 'postgres',
      password: 'geheim',
      database: 'shantiman_dev',
      synchronize: true,
      logging: true,
      entities: [
        User,
        UserProfile,
        Address,
        UserSecurity,
        Role,
        Permission,
      ],
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
