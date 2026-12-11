#!/bin/bash

curl -s \
-X POST \
-H "Content-Type: application/json" \
-d '{
  "email":"admin@shantiman.local",
  "password":"Admin123!"
}' \
http://localhost:3000/auth/login \
| node -e "
let d='';
process.stdin.on('data',c=>d+=c);
process.stdin.on('end',()=>{
 const j=JSON.parse(d);
 console.log(j.accessToken || '');
});
"
