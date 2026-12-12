# SHANTIMAN Copilot Context

## Projekt

SHANTIMAN

NestJS + PostgreSQL + TypeORM

Multi Tenant Membership Platform
für Yoga-, Pilates- und Bewegungsstudios.

---

## Arbeitsweise

Immer zuerst:

1. Diagnose
2. Patch Script
3. Build
4. Test
5. SQL Validation
6. Commit

---

## Bevorzugte Ausgabe

Keine manuellen Editor-Schritte.

Stattdessen:

- Patch Scripts
- Install Scripts
- Build Scripts
- curl Test Scripts
- SQL Validation Scripts

---

## Kennzeichnungen

🖥️ Host-VM

Für:

- docker
- git
- curl

---

🐳 Backend-Container

Für:

- NestJS Code
- npm
- source files

---

🐘 PostgreSQL

Für:

- SQL
- Tabellen
- Datenvalidierung

---

## Datenbank

TypeORM

synchronize = false

Alle Schemaänderungen explizit durchführen.

Keine impliziten Migrationen.

---

## Registration

MVP Entscheidung:

emailVerified = true

später:

Commit 046

Email Verification

---

## Aktueller Stand

Aktueller Commit:

85f3a25

045B registration user creation workflow

Nächster Commit:

045C Duplicate User Protection

