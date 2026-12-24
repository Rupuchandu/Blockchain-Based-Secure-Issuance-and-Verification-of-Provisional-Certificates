# PostgreSQL Database Design (`certverify`)

<<<<<<< HEAD
The initial 14 relational tables are defined in `database/migrations/001_initial_schema.sql`:

1. `users` — Passwordless accounts with `did`, `role_id`, `institution_id`, `account_status`, and nullable `archived_at` for access-preserving soft deletion (migration `002_user_archival`).
2. `roles` — Seeded with `ADMIN`, `ISSUER`, `HOLDER`, and `VERIFIER`.
3. `institutions` — Educational institution metadata and `issuer_did`.
4. `student_profiles` — Roll number, registration number, degree, branch, academic year, graduation year, CGPA.
5. `certificate_templates` — Versioned JSONB layout & field configuration.
6. `credentials` — Issued credential metadata, `credential_hash` (SHA-256), `template_version`, immutable `credential_claims` & `template_snapshot`, `idempotency_key`, status, delivery status, and e-IDStack OOB exchange/offer tracking (migration `005_ids_api_guide`).
7. `blockchain_records` — Ledger operation types (`CREDENTIAL_ISSUE`, `CREDENTIAL_VERIFY`, `CREDENTIAL_REVOKE`, etc.) and references.
8. `credential_shares` — SHA-256 hashed sharing tokens (`token_hash`), expiration, and revocation timestamps.
9. `verification_logs` — Every verification check outcome across signature, integrity, expiration, and revocation.
10. `failed_verification_logs` — Append-only failure log protected against `UPDATE`/`DELETE` via trigger `trg_failed_verification_logs_immutable`.
11. `authentication_challenges` — Single-use SHA-256 hashed auth challenges with UTC expiration; migration `004_mobile_auth_approval` adds hashed mobile/poll tokens and temporary proof/approval state for QR login.
12. `sessions` — SHA-256 hashed session and CSRF tokens with revocation support.
13. `audit_logs` — Append-only security audit trail protected via trigger `trg_audit_logs_immutable`.
14. `notifications` — User-targeted in-app notifications with `archived_at` for user-scoped soft deletion (migration `003_notification_archival`).
15. `ids_verification_requests` — Verifier-owned, expiring references for e-IDStack wallet proof requests; stores terminal trust booleans and links each finalized request to its verification log without storing revealed credential attributes.
=======
## 1. Overview

CertVerify uses **PostgreSQL 15+** (verified live on **PostgreSQL 18**) in UTC session mode (`options: '-c timezone=UTC'` in `backend/src/config/db.js`).

Design principles:
- **Normalized to 3NF** across **14 core relational tables** plus `schema_migrations`.
- **UUID primary keys** generated via `pgcrypto`'s `gen_random_uuid()`.
- **Passwordless identity model**: zero password hash columns anywhere in `users`.
- **JSONB** used only for genuinely flexible structured data (`template_configuration`, `credential_claims`, `template_snapshot`, `diagnostic_info`, `metadata`).
- **Immutable historical snapshots**: updating a template increments `version`, while previously issued credentials retain their own `template_version`, `template_snapshot`, and canonical SHA-256 `credential_hash`.
- **Append-only security logs**: PostgreSQL triggers `trg_audit_logs_immutable` and `trg_failed_verification_logs_immutable` raise exceptions on any `UPDATE` or `DELETE`.
- **Token hashing**: raw session tokens, CSRF tokens, auth challenges, and QR/deep-link sharing tokens are never stored — only SHA-256 hex digests (`CHAR(64)`).

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    INSTITUTIONS ||--o{ USERS : employs_or_enrolls
    INSTITUTIONS ||--o{ STUDENT_PROFILES : scopes
    INSTITUTIONS ||--o{ CERTIFICATE_TEMPLATES : owns
    INSTITUTIONS ||--o{ CREDENTIALS : issues_under

    USERS ||--o| STUDENT_PROFILES : has_academic_profile
    USERS ||--o{ CERTIFICATE_TEMPLATES : creates
    USERS ||--o{ CREDENTIALS : issues_as_issuer
    USERS ||--o{ CREDENTIALS : receives_as_holder
    USERS ||--o{ CREDENTIAL_SHARES : shares_as_holder
    USERS ||--o{ VERIFICATION_LOGS : performs_as_verifier
    USERS ||--o{ FAILED_VERIFICATION_LOGS : attempted_by
    USERS ||--o{ SESSIONS : owns
    USERS ||--o{ AUDIT_LOGS : triggers
    USERS ||--o{ NOTIFICATIONS : receives

    CERTIFICATE_TEMPLATES ||--o{ CREDENTIALS : basis_for
    CREDENTIALS ||--o{ BLOCKCHAIN_RECORDS : anchors
    CREDENTIALS ||--o{ CREDENTIAL_SHARES : shared_via
    CREDENTIALS ||--o{ VERIFICATION_LOGS : verified_in
    CREDENTIALS ||--o{ FAILED_VERIFICATION_LOGS : failed_in
    VERIFICATION_LOGS ||--o| FAILED_VERIFICATION_LOGS : records_failure

    ROLES {
        uuid id PK
        varchar role_name UK "ADMIN|ISSUER|HOLDER|VERIFIER"
        text description
        timestamptz created_at
    }
    INSTITUTIONS {
        uuid id PK
        varchar institution_name
        varchar institution_code UK
        text address
        text logo_reference
        varchar issuer_did
        varchar status "ACTIVE|INACTIVE"
        timestamptz created_at
        timestamptz updated_at
    }
    USERS {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar did UK
        uuid role_id FK
        uuid institution_id FK
        varchar account_status "ACTIVE|INACTIVE|SUSPENDED"
        timestamptz created_at
        timestamptz updated_at
        timestamptz last_login_at
    }
    STUDENT_PROFILES {
        uuid id PK
        uuid user_id FK, UK
        uuid institution_id FK
        varchar roll_number
        varchar registration_number
        varchar degree
        varchar branch
        varchar academic_year
        integer graduation_year "1950..2100"
        numeric cgpa "0.00..10.00"
        timestamptz created_at
        timestamptz updated_at
    }
    CERTIFICATE_TEMPLATES {
        uuid id PK
        uuid institution_id FK
        uuid created_by FK
        varchar template_name
        text description
        jsonb template_configuration
        integer version ">=1"
        varchar status "ACTIVE|ARCHIVED|DRAFT"
        timestamptz created_at
        timestamptz updated_at
    }
    CREDENTIALS {
        uuid id PK
        varchar credential_identifier UK
        uuid template_id FK
        integer template_version
        uuid issuer_id FK
        uuid holder_id FK
        uuid institution_id FK
        varchar issuer_did
        varchar schema_reference
        varchar credential_definition_reference
        char credential_hash "SHA-256 hex (64)"
        varchar credential_reference
        jsonb credential_claims
        jsonb template_snapshot
        varchar idempotency_key UK
        timestamptz issued_at
        timestamptz expires_at
        varchar credential_status
        varchar delivery_status "PENDING|DELIVERED|FAILED"
        timestamptz created_at
        timestamptz updated_at
    }
    BLOCKCHAIN_RECORDS {
        uuid id PK
        uuid credential_id FK
        varchar operation_type
        varchar network_name
        varchar ledger_reference
        varchar operation_status "PENDING|CONFIRMED|FAILED|SIMULATED"
        timestamptz created_at
        timestamptz updated_at
    }
    CREDENTIAL_SHARES {
        uuid id PK
        uuid credential_id FK
        uuid holder_id FK
        char token_hash UK "SHA-256 hex (64)"
        varchar sharing_method "QR_CODE|DEEP_LINK"
        timestamptz expires_at
        boolean is_active
        timestamptz created_at
        timestamptz revoked_at
    }
    VERIFICATION_LOGS {
        uuid id PK
        uuid credential_id FK
        uuid verifier_id FK
        varchar verification_method "QR_CODE|DEEP_LINK|PRESENTATION"
        varchar verification_status
        varchar signature_status
        varchar integrity_status
        varchar expiration_status
        varchar revocation_status
        text failure_reason
        timestamptz verified_at
    }
    FAILED_VERIFICATION_LOGS {
        uuid id PK
        uuid verification_log_id FK
        uuid credential_id FK
        uuid verifier_id FK
        text failure_reason
        varchar failure_category
        uuid correlation_id
        jsonb diagnostic_info
        timestamptz created_at
    }
    AUTHENTICATION_CHALLENGES {
        uuid id PK
        char challenge_hash UK "SHA-256 hex (64)"
        varchar request_reference
        varchar intended_role "ADMIN|ISSUER|HOLDER|VERIFIER"
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }
    SESSIONS {
        uuid id PK
        char session_token_hash UK "SHA-256 hex (64)"
        uuid user_id FK
        char csrf_token_hash "SHA-256 hex (64)"
        timestamptz expires_at
        timestamptz created_at
        timestamptz last_activity_at
        timestamptz revoked_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        varchar action
        varchar resource_type
        varchar resource_id
        varchar result "SUCCESS|FAILURE|DENIED"
        jsonb metadata
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        varchar title
        text message
        varchar notification_type "INFO|SUCCESS|WARNING|ERROR"
        boolean is_read
        timestamptz created_at
        timestamptz read_at
    }
```

> **Note on supporting table `schema_migrations`**: tracks applied SQL migration versions (`version PK`, `applied_at TIMESTAMPTZ`) so `npm run db:migrate` skips already-applied migrations safely.

## 3. Core Tables & Constraints

| # | Table | Primary Key | Key Foreign Keys & `ON DELETE` | Notable `UNIQUE` / `CHECK` Constraints |
| --- | --- | --- | --- | --- |
| 1 | `users` | `id` (UUID) | `role_id -> roles(id) RESTRICT`, `institution_id -> institutions(id) SET NULL` | `UNIQUE(email)`, `UNIQUE(did)`, `account_status IN ('ACTIVE','INACTIVE','SUSPENDED')` |
| 2 | `roles` | `id` (UUID) | — | `UNIQUE(role_name)`, `role_name IN ('ADMIN','ISSUER','HOLDER','VERIFIER')` |
| 3 | `institutions` | `id` (UUID) | — | `UNIQUE(institution_code)`, `status IN ('ACTIVE','INACTIVE')` |
| 4 | `student_profiles` | `id` (UUID) | `user_id -> users(id) CASCADE`, `institution_id -> institutions(id) RESTRICT` | `UNIQUE(user_id)`, `UNIQUE(institution_id, roll_number)`, `UNIQUE(institution_id, registration_number)`, `graduation_year BETWEEN 1950 AND 2100`, `cgpa BETWEEN 0.00 AND 10.00` |
| 5 | `certificate_templates` | `id` (UUID) | `institution_id -> institutions(id) RESTRICT`, `created_by -> users(id) RESTRICT` | `version >= 1`, `status IN ('ACTIVE','ARCHIVED','DRAFT')`, JSONB `template_configuration` |
| 6 | `credentials` | `id` (UUID) | `template_id -> certificate_templates(id) RESTRICT`, `issuer_id/holder_id -> users(id) RESTRICT`, `institution_id -> institutions(id) RESTRICT` | `UNIQUE(credential_identifier)`, `UNIQUE(idempotency_key)`, `credential_status` & `delivery_status` CHECKs, immutable JSONB `credential_claims` & `template_snapshot` |
| 7 | `blockchain_records` | `id` (UUID) | `credential_id -> credentials(id) SET NULL` | `operation_type` CHECK, `operation_status IN ('PENDING','CONFIRMED','FAILED','SIMULATED')` |
| 8 | `credential_shares` | `id` (UUID) | `credential_id -> credentials(id) CASCADE`, `holder_id -> users(id) CASCADE` | `UNIQUE(token_hash)`, `sharing_method IN ('QR_CODE','DEEP_LINK')` |
| 9 | `verification_logs` | `id` (UUID) | `credential_id -> credentials(id) SET NULL`, `verifier_id -> users(id) RESTRICT` | Checks on `verification_method`, `verification_status`, `signature_status`, `integrity_status`, `expiration_status`, `revocation_status` |
| 10 | `failed_verification_logs` | `id` (UUID) | `verification_log_id -> verification_logs(id) RESTRICT`, `credential_id -> credentials(id) SET NULL`, `verifier_id -> users(id) SET NULL` | `failure_category` CHECK, **append-only trigger `trg_failed_verification_logs_immutable`** |
| 11 | `authentication_challenges` | `id` (UUID) | — | `UNIQUE(challenge_hash)`, `intended_role` CHECK (unbound prior to proof presentation for privacy & replay safety) |
| 12 | `sessions` | `id` (UUID) | `user_id -> users(id) CASCADE` | `UNIQUE(session_token_hash)`, stores hashed session/CSRF tokens and `last_activity_at` |
| 13 | `audit_logs` | `id` (UUID) | `user_id -> users(id) SET NULL` | `result IN ('SUCCESS','FAILURE','DENIED')`, **append-only trigger `trg_audit_logs_immutable`** |
| 14 | `notifications` | `id` (UUID) | `user_id -> users(id) CASCADE` | `notification_type IN ('INFO','SUCCESS','WARNING','ERROR')`, `read_at` timestamp |

## 4. Indexes

- **Users**: `idx_users_role_id`, `idx_users_institution_id`, `idx_users_account_status` (+ unique indexes on `email`, `did`)
- **Student Profiles**: `idx_student_profiles_roll_number`, `idx_student_profiles_reg_number`, `idx_student_profiles_institution_id` (+ unique indexes on `user_id`, `(institution_id, roll_number)`, `(institution_id, registration_number)`)
- **Templates**: `idx_templates_institution_status`
- **Credentials**: `idx_credentials_issuer_id`, `idx_credentials_holder_id`, `idx_credentials_institution_id`, `idx_credentials_template_id`, `idx_credentials_status`, `idx_credentials_issued_at` (+ unique indexes on `credential_identifier`, `idempotency_key`)
- **Blockchain Records**: `idx_blockchain_records_cred_id`, `idx_blockchain_records_created_at`
- **Credential Shares**: `idx_credential_shares_cred_id`, `idx_credential_shares_holder_id` (+ unique index on `token_hash`)
- **Verification Logs**: `idx_verification_logs_cred_id`, `idx_verification_logs_verifier_id`, `idx_verification_logs_verified_at`
- **Failed Verification Logs**: `idx_failed_verifications_created_at`, `idx_failed_verifications_category`
- **Challenges & Sessions**: `idx_auth_challenges_expires_at`, `idx_sessions_user_id`, `idx_sessions_expires_at`
- **Audit Logs & Notifications**: `idx_audit_logs_user_id`, `idx_audit_logs_created_at`, `idx_notifications_user_unread`, `idx_notifications_user_created`

## 5. Migrations, Seeding & Backup

See [../database/README.md](../database/README.md) for exact Windows PowerShell commands covering setup, migrations (`001`–`003`), idempotent seeding, and `pg_dump`/`pg_restore` backup & restore.
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
