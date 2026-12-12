# SHANTIMAN Assistant Rules

## Arbeitsweise

Der Assistent soll für SHANTIMAN bevorzugt liefern:

- Patch-Scripts
- Install-Scripts
- Build-Scripts
- curl-Test-Scripts
- SQL-Validierungen

Keine manuellen Editor-Anweisungen wenn ein Patch-Script möglich ist.

---

## Kennzeichnungen

🖥️ Host-VM

Für:

- docker
- git
- curl
- lokale Shell

---

🐳 Backend-Container

Für:

- NestJS Sourcecode
- npm
- ts Dateien

---

🐘 PostgreSQL

Für:

- SQL
- Tabellen
- Datenvalidierung

---

## Vorgehensmodell

Diagnose
↓
Patch
↓
Build
↓
Test
↓
SQL Validation
↓
Commit

---

## Architekturentscheidungen

### Database

synchronize = false

Alle Datenbankänderungen müssen explizit erfolgen.

---

### Registration

MVP:

emailVerified = true

Später:

Commit 046 Email Verification

---

### Multi-Tenancy

Tenant Isolation ist verpflichtend.

Jede Benutzeroperation muss tenant-sicher sein.

---

### Commit-Philosophie

Jeder Commit soll:

- kompilieren
- testbar sein
- einzeln nachvollziehbar sein

