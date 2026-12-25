#!/bin/bash
# Usage (backend container): ./scripts/installers/set-test-user-password.sh <email>
# Asks for the new password, or reads it from NEW_PASSWORD.
set -e

EMAIL="$1"

if [ -z "$EMAIL" ]; then
  echo "Usage: $0 <email>" >&2
  exit 1
fi

if [ -z "$NEW_PASSWORD" ]; then
  read -rsp "New password for $EMAIL: " NEW_PASSWORD
  echo ""
fi

if [ "${#NEW_PASSWORD}" -lt 12 ]; then
  echo "Password must have at least 12 characters" >&2
  exit 1
fi

export EMAIL NEW_PASSWORD

node --input-type=module <<'EOF'
import { existsSync } from 'node:fs';
import bcrypt from 'bcrypt';
import pg from 'pg';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const { EMAIL, NEW_PASSWORD, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } =
  process.env;

const client = new pg.Client({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
});

await client.connect();

try {
  const result = await client.query(
    'UPDATE users SET "passwordHash" = $1 WHERE email = $2 RETURNING email',
    [await bcrypt.hash(NEW_PASSWORD, 12), EMAIL],
  );

  if (result.rows.length === 0) {
    console.error('User not found:', EMAIL);
    process.exitCode = 1;
  } else {
    console.log(`Password updated: ${EMAIL} (${DB_NAME})`);
  }
} finally {
  await client.end();
}
EOF
