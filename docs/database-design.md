# PostgreSQL Database Design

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
