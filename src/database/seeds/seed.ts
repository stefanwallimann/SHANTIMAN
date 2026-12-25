import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';

import { Role } from '../../roles/entities/role.entity.js';
import { Permission } from '../../permissions/entities/permission.entity.js';

// Already set variables take precedence over .env.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} missing`);
  }

  return value;
}

const dataSource = new DataSource({
  type: 'postgres',
  host: requiredEnv('DB_HOST'),
  port: Number(requiredEnv('DB_PORT')),
  username: requiredEnv('DB_USER'),
  password: requiredEnv('DB_PASSWORD'),
  database: requiredEnv('DB_NAME'),

  entities: [Role, Permission],
});

async function seed() {
  await dataSource.initialize();

  const roleRepo = dataSource.getRepository(Role);
  const permissionRepo = dataSource.getRepository(Permission);

  const roles = [
    'SUPER_ADMIN',
    'STAFF_MEMBER',
    'TRAINER',
    'MEMBER',
  ];

  const permissions = [
    'users.read',
    'users.create',
    'users.update',
    'users.delete',

    'courses.read',
    'courses.create',
    'courses.update',
    'courses.delete',

    'bookings.read',
    'bookings.create',
    'bookings.cancel',

    'content.publish',
    'content.unpublish',

    'settings.manage',
    'roles.manage',
  ];

  for (const roleName of roles) {
    const exists = await roleRepo.findOne({
      where: { name: roleName },
    });

    if (!exists) {
      await roleRepo.save({
        name: roleName,
      });
    }
  }

  for (const permissionName of permissions) {
    const exists = await permissionRepo.findOne({
      where: { name: permissionName },
    });

    if (!exists) {
      await permissionRepo.save({
        name: permissionName,
      });
    }
  }

  console.log('✅ SHANTIMAN Seed erfolgreich');

  await dataSource.destroy();
}

seed().catch(console.error);
