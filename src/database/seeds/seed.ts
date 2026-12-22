import 'reflect-metadata';
import { DataSource } from 'typeorm';

import { Role } from '../../roles/entities/role.entity.js';
import { Permission } from '../../permissions/entities/permission.entity.js';

const dataSource = new DataSource({
  type: 'postgres',
  host: 'postgres',
  port: 5432,
  username: 'postgres',
  password: 'geheim',
  database: 'shantiman_dev',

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
