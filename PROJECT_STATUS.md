# SHANTIMAN Backend - Project Status

Stand: 13.12.2026

Aktueller Git Commit:
ed74f56

Titel:
048 audit logging for security events

---

# Aktueller Projektstatus

## Infrastruktur

✅ PostgreSQL

✅ TypeORM

✅ Docker

✅ NestJS

---

## Sicherheit

✅ bcrypt Password Hashing

✅ JWT Authentication

✅ JWT Auth Guard

✅ Roles Guard

✅ Permissions Guard

✅ RBAC

---

## Multi Tenancy

✅ Tenants

✅ Tenant Locations

✅ Tenant Staff

✅ Tenant User Roles

✅ Tenant-aware JWT

✅ Tenant-aware Filtering

✅ Tenant Isolation

---

## Kursverwaltung

✅ Courses

✅ Course Sessions

✅ Bookings

---

## Membership Engine

✅ Membership Products

✅ Memberships

✅ Credit Transactions

✅ Usage Enforcement

---

## Attendance Engine

✅ Check-In

✅ Completion

✅ No-Show Handling

✅ Credit Consumption

✅ Analytics

---

## Notifications

✅ Notification Inbox

✅ Read Tracking

✅ Reminder Engine

✅ Dashboard

✅ Processing Pipeline

---

## Member Portal

✅ Dashboard

✅ Notifications

✅ Attendance History

✅ Booking Self Service

✅ Waitlist Self Service

---

## Registration

✅ Registration Request

✅ Consent Handling

✅ Token Hashing

✅ Registration Completion

✅ User Creation

✅ TenantUser Creation

✅ Registration Status Lifecycle

✅ emailVerified (MVP)

✅ Duplicate User Protection

✅ Duplicate Pending Protection

✅ Token Validation

✅ Token Expiration Validation

✅ Registration Unit Tests

---

# Letzter erfolgreicher Test

Registration Workflow

POST /registration/request
✅

POST /registration/complete
✅

User Creation
✅

TenantUser Creation
✅

Registration COMPLETED
✅

---

045C Duplicate User Protection
✅

045D Registration Token Validation
✅

---

# Nächster Commit

046 Email Verification



---

## Security Workflows

✅ Registration Workflow

✅ Email Verification

✅ Password Reset

✅ Security Audit Logging

---

## Audit Events

✅ USER_REGISTERED

✅ EMAIL_VERIFIED

✅ PASSWORD_RESET_COMPLETED

---

# Nächster Commit

049 GDPR Self Service
