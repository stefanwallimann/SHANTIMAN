#!/bin/bash

#
# Attendance Entity Import
#

grep -q "Attendance" src/app.module.ts

if [ $? -ne 0 ]; then

sed -i "/MembershipTransaction/a\\
\\
import { Attendance }\\
  from './attendances/entities/attendance.entity.js';" \
src/app.module.ts

fi

#
# AttendancesModule Import
#

grep -q "AttendancesModule" src/app.module.ts

if [ $? -ne 0 ]; then

sed -i "/MembershipsModule/a\\
\\
import { AttendancesModule }\\
  from './attendances/attendances.module.js';" \
src/app.module.ts

fi

echo ""
echo "⚠️ Bitte app.module.ts prüfen."
echo "sed kann bei formatierten Dateien Imports falsch platzieren."
echo ""
echo "Kontrolle:"
echo "grep -n 'Attendance' src/app.module.ts"
echo "grep -n 'AttendancesModule' src/app.module.ts"
echo ""
