# Testing Report & Guide

## Automated Test Suites (`backend/tests/`)

1. `securityAndCrypto.test.js`
   - Canonical JSON deterministic SHA-256 digest generation.
   - Tampering detection on modified academic claims.
   - High-entropy token generation.
   - Server-side RBAC permission matrix enforcement across `ADMIN`, `ISSUER`, `HOLDER`, and `VERIFIER`.

2. `apiIntegration.test.js` (Supertest + Stateful In-Memory PostgreSQL Query Stub)
   - `GET /api/v1/health` availability check.
   - Unauthenticated access rejection (`401`).
   - Challenge replay attack prevention (`401` on second use).
   - CSRF header enforcement (`403`) and cross-role RBAC denials (`403`).
   - End-to-end flow: Issuer issues credential -> Holder shares deep link -> Verifier validates (`VALID`) -> Holder downloads PDF (`application/pdf`) & Verifier PDF download blocked (`403`) -> Tampered claim verification triggers `INVALID_TAMPERED` -> Issuer revokes credential -> Verifier re-verifies (`INVALID_REVOKED`) -> Admin retrieves logged failure in `/api/v1/logs/failed-verifications`.

## Commands

```bash
npm test
npm run test:frontend
```

## Scope Note
Local tests execute against a stateful in-memory `pg` pool stub because PostgreSQL is not installed on the current host machine. Live PostgreSQL integration tests require running `npm run db:migrate && npm run db:seed:dev` against a PostgreSQL 15+ instance.
