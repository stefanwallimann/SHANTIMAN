# SHANTIMAN Backend - Project Status

Stand: 2026-12-12

Aktueller Commit:
85f3a25

Titel:
045B registration user creation workflow

---

# Aktueller MVP Status

## Security

✅ bcrypt Password Hashing
✅ JWT Authentication
✅ JWT Guard
✅ RBAC
✅ Permissions

## Multi-Tenancy

✅ Tenant Isolation
✅ Tenant-aware JWT
✅ Tenant Repository Filtering

## Membership Engine

✅ Membership Products
✅ Membership Creation
✅ Credit Transactions

## Attendance Engine

✅ Check-In
✅ Completion
✅ Usage Enforcement
✅ Credit Consumption
✅ Analytics

## Notifications

✅ Notification Inbox
✅ Reminder Engine
✅ Notification Processing
✅ Notification Dashboard

## Member Portal

✅ Dashboard
✅ Memberships
✅ Attendances
✅ Notifications
✅ Bookings
✅ Waitlist

## Registration

✅ Registration Request
✅ Registration Completion
✅ User Creation
✅ TenantUser Creation
✅ Token Hashing
✅ completedAt
✅ emailVerified (MVP)

---

# Aktuell abgeschlossene Commits

001 NestJS connected to PostgreSQL via TypeORM
002 Initial RBAC database model
004 User management and bcrypt password hashing
005 User authentication
006 JWT token generation
007 JWT authentication guard
008 RolesGuard
009 PermissionsGuard

010 Tenant and course session modules
011 Tenants, course sessions and bookings
012 Bookings module and permission matrix
013 Additional multi tenancy
014 Tenant-aware JWT
015 Tenant-aware filtering

016 Membership products and credit transactions

017 Attendance workflow
018 Usage period enforcement
019 Attendance analytics

020 Attendance and notifications
021 Notification inbox
022 Reminder scans
023 Reminder monitoring
024 Notification dashboard
025 Hide password hashes
026 Security hardening
027 Notification processing

039 Member Dashboard API
040 Notifications and Attendance History
041 Member Booking Self Service
042 Member Waitlist Self Service

043A Registration Foundation
043B Registration Service Logic
044A Registration API Foundation
044A.1 Consent Handling
044B Registration Request Integration
045A Registration Completion Foundation
045A.1 Registration Integration
045A.2 Registration Dependencies
045B Registration User Creation Workflow

---

# Nächster Commit

045C Duplicate User Protection

Ziele:

- Keine doppelte Registration
- Keine doppelte E-Mail
- 409 Responses
- Schutz gegen offene PENDING Registrierungen

