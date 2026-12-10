#!/bin/bash

mkdir -p src/migrations

cat > src/migrations/20261205-create-waitlists.ts <<'TS'
import {
  MigrationInterface,
  QueryRunner,
  Table,
} from 'typeorm';

export class CreateWaitlists20261205
implements MigrationInterface {

  async up(
    queryRunner: QueryRunner,
  ): Promise<void> {

    await queryRunner.createTable(
      new Table({
        name: 'waitlists',

        columns: [

          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },

          {
            name: 'tenant_id',
            type: 'uuid',
          },

          {
            name: 'session_id',
            type: 'uuid',
          },

          {
            name: 'user_id',
            type: 'uuid',
          },

          {
            name: 'position',
            type: 'integer',
          },

          {
            name: 'created_at',
            type: 'timestamp',
            default: 'now()',
          },

          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'now()',
          },
        ],
      }),
    );
  }

  async down(
    queryRunner: QueryRunner,
  ): Promise<void> {

    await queryRunner.dropTable(
      'waitlists',
    );
  }
}
TS

echo "✅ Waitlist migration created"
