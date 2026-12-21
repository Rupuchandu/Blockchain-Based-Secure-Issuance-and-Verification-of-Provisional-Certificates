# CertVerify PostgreSQL Database Guide

## Overview

CertVerify uses PostgreSQL as its sole relational database. All 14 required tables are defined in `migrations/001_initial_schema.sql` with UUID primary keys, foreign key relationships, check constraints, unique constraints, UTC timestamps, performance indexes, and immutability triggers on `audit_logs` and `failed_verification_logs`.

## Setup & Migrations

1. Create the PostgreSQL database and dedicated role:

```sql
CREATE USER certverify_app WITH PASSWORD 'replace_with_strong_password';
CREATE DATABASE certverify OWNER certverify_app;
```

2. Configure `DATABASE_URL` in `backend/.env`:

```env
DATABASE_URL=postgresql://certverify_app:replace_with_strong_password@localhost:5432/certverify
```

3. Run migrations and baseline role seeds:

```bash
npm run db:migrate
npm run db:seed
```

4. (Development only) Load sample institution, users, student profile, and certificate template:

```bash
npm run db:seed:dev
```

## Backup and Restore Commands

### Backup (Custom compressed format)

```bash
pg_dump --format=custom --no-owner --no-privileges --file="certverify_backup_$(date +%Y%m%d_%H%M%S).dump" "$DATABASE_URL"
```

### Restore

```bash
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$DATABASE_URL" certverify_backup_YYYYMMDD_HHMMSS.dump
```
