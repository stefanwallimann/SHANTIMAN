#!/bin/bash

cat > COPILOT.md <<'MARKDOWN'
# SHANTIMAN Copilot Context

## Projekt

SHANTIMAN

NestJS + PostgreSQL + TypeORM

Multi Tenant Membership Platform
für Yoga-, Pilates- und Bewegungsstudios.

---

# Architektur

Backend:

- NestJS
- PostgreSQL
- TypeORM

Mandantenfähig:

- Tenant
- TenantUser
- TenantStaff
- TenantUserRole

Authentifizierung:

- JWT
- Roles
- Permissions

Datenbank:

- synchronize = false
- Alle Schemaänderungen explizit
- Keine automatischen Migrationen

---

# Arbeitsweise

Immer:

1. Analyse
2. Generator Script
3. Install Script
4. Build
5. Test Script
6. SQL Validation
7. Commit

Keine manuellen Editor-Schritte.

Bevorzugte Artefakte:

- Generator Scripts
- Installer Scripts
- Test Scripts
- Validation Scripts
- curl Scripts

---

# Infrastruktur

## 🖥️ Host VM

Verwenden für:

- git
- docker
- curl
- documentation

## 🐳 Backend Container

Verwenden für:

- NestJS Source
- npm
- Build
- Tests

## 🐘 PostgreSQL

Verwenden für:

- SQL
- Tabellen
- Datenvalidierung

---

# Abgeschlossene Commits

## Commit 039

Member Self Service Dashboard

- GET /me/profile
- GET /me/memberships
- GET /me/bookings

## Commit 040

Notifications & Attendance History

- GET /me/notifications
- GET /me/attendances

## Commit 041

Member Booking Self Service

- POST /me/bookings
- DELETE /me/bookings/:id

## Commit 042

Member Waitlist Self Service

- GET /me/waitlist
- POST /me/waitlist
- DELETE /me/waitlist/:id

## Commit 043

Registration Foundation

- RegistrationRequest Entity
- RegistrationStatus Enum
- RegistrationService
- RegistrationModule

## Commit 044

Registration Request API

- POST /registration/request
- Consent Handling
- Enumeration Protection
- Token Hashing
- Request Integration

## Commit 045A

Registration Completion Foundation

- GET /registration/:token
- POST /registration/complete

## Commit 045A.1

Registration Runtime Integration

- AppModule
- Entity Registration

## Commit 045A.2

Registration Dependency Wiring

- UsersModule Integration
- TenantUser Repository Integration

---

# Sicherheitsentscheidungen

## Registration

Token:

- bcrypt Hash
- niemals Klartext speichern

Expiration:

- 24 Stunden

Enumeration Protection:

- immer identische Antwort

Consent:

- acceptedTerms
- acceptedPrivacyPolicy

MVP Entscheidung:

- emailVerified = true

Später:

- Commit 046 Email Verification

---

# MVP Status

## Fertig

- Auth
- RBAC
- Tenants
- Member Portal
- Bookings
- Waitlists
- Notifications
- Attendance
- Registration Request

## In Arbeit

Commit 045B

Registration User Creation Workflow

---

# Geplante nächste Commits

## Commit 045B

Registration Completion Workflow

- Token Validation
- User Creation
- TenantUser Creation
- Registration COMPLETED

## Commit 046

Email Verification

## Commit 047

Password Reset

---

# Wichtige Architekturentscheidungen

Registration soll verwenden:

UsersService.create()

Keine Duplikation der Passwortlogik.

TenantUser wird direkt gespeichert.

Spätere Optimierung:

findByToken() über Lookup Key statt Vollscan.

---

# Aktueller Zustand

Build Status:

✅ Grün

Aktueller Fokus:

Commit 045B Registration User Creation Workflow

MARKDOWN

echo "✅ COPILOT.md aktualisiert"
