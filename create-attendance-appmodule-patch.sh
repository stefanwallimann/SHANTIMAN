#!/bin/bash

APP=src/app.module.ts

#
# Attendance Entity Import
#

grep -q "attendances/entities/attendance.entity" "$APP"

if [ $? -ne 0 ]; then

sed -i "/membership-transaction.entity.js';/a\\
\\
import { Attendance }\\
  from './attendances/entities/attendance.entity.js';" \
"$APP"

fi

#
# AttendancesModule Import
#

grep -q "attendances.module.js" "$APP"

if [ $? -ne 0 ]; then

sed -i "/memberships.module.js';/a\\
\\
import { AttendancesModule }\\
  from './attendances/attendances.module.js';" \
"$APP"

fi

#
# TypeORM entities
#

grep -q "Attendance," "$APP"

if [ $? -ne 0 ]; then

sed -i "/MembershipTransaction,/a\\
\\
        Attendance," \
"$APP"

fi

#
# Module registration
#

grep -q "AttendancesModule," "$APP"

if [ $? -ne 0 ]; then

sed -i "/MembershipsModule,/a\\
\\
    AttendancesModule," \
"$APP"

fi

echo ""
echo "================================="
echo "Attendance AppModule Patch Done"
echo "================================="
echo ""
echo "Verify:"
echo ""
echo "grep -n Attendance src/app.module.ts"
echo ""
