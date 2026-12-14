#!/bin/bash
set -e

EMAIL="${1:-stefan@test.ch}"
PASSWORD="${2:-Password123!}"

echo ""
echo "========================================"
echo "SET TEST USER PASSWORD"
echo "========================================"
echo "User: $EMAIL"
echo ""

node --input-type=module <<EOF
import bcrypt from 'bcrypt';
import pg from 'pg';

const { Client } = pg;

const email = '$EMAIL';
const password = '$PASSWORD';

const hash = await bcrypt.hash(
  password,
  12,
);

const client = new Client({
  host: 'postgres',
  port: 5432,
  user: 'postgres',
  database: 'shantiman_dev',
});

await client.connect();

const result = await client.query(
  'UPDATE users SET "passwordHash" = \$1 WHERE email = \$2 RETURNING id, email',
  [hash, email],
);

if (result.rows.length === 0) {
  console.error('User not found:', email);
  process.exit(1);
}

console.log('Updated:');
console.table(result.rows);

await client.end();
EOF

echo ""
echo "Password set successfully"
echo ""
echo "Email: $EMAIL"
echo "Password: $PASSWORD"
echo ""
