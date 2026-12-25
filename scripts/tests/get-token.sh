#!/bin/bash

if [ -z "$SHANTIMAN_ADMIN_PASSWORD" ]; then
  echo "SHANTIMAN_ADMIN_PASSWORD is not set" >&2
  exit 1
fi

export SHANTIMAN_ADMIN_PASSWORD

curl -s \
-X POST \
-H "Content-Type: application/json" \
-d "$(node -p 'JSON.stringify({
  email: "admin@shantiman.local",
  password: process.env.SHANTIMAN_ADMIN_PASSWORD,
})')" \
http://localhost:3000/auth/login \
| node -e "
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
 const j=JSON.parse(d);
 console.log(j.accessToken || '');
});
"
