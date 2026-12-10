#!/bin/bash

mkdir -p src/notifications/enums

cat > src/notifications/enums/notification-status.enum.ts <<'TS'
export enum NotificationStatus {
  PENDING = 'PENDING',

  PROCESSING = 'PROCESSING',

  SENT = 'SENT',

  FAILED = 'FAILED',
}
TS

cat > src/notifications/enums/notification-type.enum.ts <<'TS'
export enum NotificationType {
  WAITLIST_PROMOTED =
    'WAITLIST_PROMOTED',

  BOOKING_CREATED =
    'BOOKING_CREATED',

  BOOKING_CANCELLED =
    'BOOKING_CANCELLED',

  ATTENDANCE_REMINDER =
    'ATTENDANCE_REMINDER',

  MEMBERSHIP_EXPIRING =
    'MEMBERSHIP_EXPIRING',

  LOW_CREDITS =
    'LOW_CREDITS',
}
TS

echo "✅ Notification enums created"
