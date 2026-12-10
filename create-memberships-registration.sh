#!/bin/bash

grep -q "MembershipsModule" src/app.module.ts

if [ $? -eq 0 ]; then
  echo "✅ MembershipsModule already registered"
  exit 0
fi

cp src/app.module.ts src/app.module.ts.bak

sed -i "/MembershipProductsModule/a\\
import { MembershipsModule }\\
  from './memberships/memberships.module.js';" src/app.module.ts

sed -i "/MembershipProductsModule,/a\\
\\
    MembershipsModule," src/app.module.ts

echo ""
echo "✅ MembershipsModule registered"
echo ""
echo "Restart watcher if required"
echo ""
