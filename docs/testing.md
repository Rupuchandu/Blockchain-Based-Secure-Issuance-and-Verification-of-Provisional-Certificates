# Testing Report & Guide

## Automated Test Suites (`backend/tests/`)

1. `securityAndCrypto.test.js`
   - Canonical JSON deterministic SHA-256 digest generation.
   - Tampering detection on modified academic claims.
   - High-entropy opaque token generation.
   - Server-side RBAC permission matrix enforcement across `ADMIN`, `ISSUER`, `HOLDER`, and `VERIFIER`.
   - Safe pagination parameter parsing (`parsePagination`).

2. `apiIntegration.test.js` (Supertest + Stateful In-Memory PostgreSQL Query Stub)
   - `GET /api/v1/health` availability check.
   - Unauthenticated access rejection (`401`).
   - Challenge replay attack prevention (`401` on second use).
   - CSRF header enforcement (`403`) and cross-role RBAC denials (`403`).
   - Full issuance → holder share → verifier `VALID` → revocation → `INVALID_REVOKED` → admin failed verification log → PDF download (`403` for verifier) → tampered claim (`INVALID_TAMPERED`) → session restore/CSRF rotation → logout flow.
   - Forged `publicKeyPem` rejection (`INVALID_INVALID_PROOF`) and unknown credential handling (`INVALID_NOT_FOUND`).

3. `livePostgresSmoke.js` (Live PostgreSQL 18 E2E Smoke Script)
   - Readiness check against live `certverify` database.
   - Passwordless DID login across all 4 roles.
   - Certificate issuance, PDF download, deep-link share creation, verification (`VALID`), and `audit_logs` immutability trigger verification.

## Commands (Windows PowerShell)

```powershell
npm test
node backend/tests/livePostgresSmoke.js
npm run build
```
