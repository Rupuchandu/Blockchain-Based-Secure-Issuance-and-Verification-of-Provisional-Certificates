# CertVerify PostgreSQL Database Guide

## Overview

CertVerify uses PostgreSQL (15+, verified on PostgreSQL 18) as its sole relational database (`certverify`). All **14 core domain tables** plus migration tracker `schema_migrations` are managed via versioned SQL migrations in `database/migrations/` using UUID primary keys, foreign key relationships, `UNIQUE` / `NOT NULL` / `CHECK` constraints, JSONB configuration columns, UTC `TIMESTAMPTZ` timestamps, performance indexes, and append-only immutability triggers on `audit_logs` and `failed_verification_logs`.

See [../docs/database-design.md](../docs/database-design.md) for full table definitions, constraints, indexes, and the Mermaid ER diagram.

## Migration Files

| Version | File | Purpose |
| --- | --- | --- |
| `001_initial_schema` | `migrations/001_initial_schema.sql` | Creates `pgcrypto`, `schema_migrations`, all 14 core tables, constraints, indexes, and immutability triggers. |
| `002_fix_utc_defaults` | `migrations/002_fix_utc_defaults.sql` | Changes `TIMESTAMPTZ` defaults from `(NOW() AT TIME ZONE 'UTC')` to `NOW()` so non-UTC database hosts store exact UTC instants. |
| `003_supporting_columns` | `migrations/003_supporting_columns.sql` | Adds `sessions.last_activity_at`, `notifications.read_at`, and additional lookup indexes on `student_profiles`, `credentials`, and `notifications`. |

## Setup & Migrations

1. Create the dedicated database role and `certverify` database as a PostgreSQL superuser:

```sql
CREATE USER certverify_app WITH PASSWORD 'replace_with_strong_password';
CREATE DATABASE certverify OWNER certverify_app;
```

2. Configure `DATABASE_URL` in `backend/.env`:

```env
DATABASE_URL=postgresql://certverify_app:replace_with_strong_password@localhost:5432/certverify
```

3. Run version-tracked migrations and baseline role seeds:

```powershell
npm run db:migrate
npm run db:seed
```

4. *(Development only)* Load sample institution, 4 role accounts (Admin, Issuer, **two** Students/Holders, Verifier), student profiles, and an active certificate template:

```powershell
npm run db:seed:dev
```

Re-running `npm run db:migrate`, `npm run db:seed`, or `npm run db:seed:dev` is completely safe and idempotent. `db:seed:dev` refuses to execute when `NODE_ENV=production`.

## Backup and Restore (Windows PowerShell)

### Backup (Custom compressed format)

```powershell
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" --format=custom --no-owner --no-privileges --file="certverify_backup_$timestamp.dump" -U certverify_app -h localhost -p 5432 certverify
```

### Restore

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" --clean --if-exists --no-owner --no-privileges -U certverify_app -h localhost -p 5432 -d certverify "certverify_backup_YYYYMMDD_HHMMSS.dump"
```
