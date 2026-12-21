# CertVerify REST API Documentation (`/api/v1`)

All endpoints return consistent JSON envelopes:

Success:
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

Error:
```json
{
  "success": false,
  "message": "Operation failed",
  "error": {
    "code": "ERROR_CODE",
    "details": []
  }
}
```

State-changing authenticated requests (`POST`, `PUT`, `PATCH`, `DELETE`) require the `certverify_session` HTTP-only cookie and `X-CSRF-Token` header.

## Endpoints

### Authentication
- `POST /api/v1/auth/challenge` — Generate single-use cryptographic challenge and IDS proof request.
- `POST /api/v1/auth/verify-proof` — Verify signed Verifiable Presentation, bind DID+Role, issue HTTP-only session cookie + CSRF token.
- `GET /api/v1/auth/session` — Validate active session and rotate CSRF token.
- `GET /api/v1/auth/profile` — Return authenticated user's profile.
- `POST /api/v1/auth/logout` — Revoke server-side session and clear cookie.
- `POST /api/v1/auth/dev-wallet-sign` — Mounted ONLY when `NODE_ENV !== 'production'` and `CREDENTIAL_INTEGRATION_MODE=development_mock`.

### Users, Roles & Institution (Admin / Authorized)
- `GET /api/v1/users` — Paginated user list with search, role, and status filters (`ADMIN`).
- `POST /api/v1/users` — Enroll user and optional student academic profile (`ADMIN`).
- `GET /api/v1/users/roles` — List roles and user counts (`ADMIN`).
- `GET /api/v1/users/holders` — List active student holders (`ADMIN`, `ISSUER`).
- `GET /api/v1/users/institution` — Read institution settings (`ADMIN`, `ISSUER`).
- `PATCH /api/v1/users/institution` — Update institution metadata (`ADMIN`).
- `GET /api/v1/users/:id`, `PATCH /api/v1/users/:id` (`ADMIN`).
- `PATCH /api/v1/users/:id/role`, `PATCH /api/v1/users/:id/status` (`ADMIN`).

### Certificate Templates (`ISSUER` only)
- `GET /api/v1/templates`, `POST /api/v1/templates`, `GET /api/v1/templates/:id`, `PUT /api/v1/templates/:id`, `POST /api/v1/templates/:id/duplicate`, `PATCH /api/v1/templates/:id/archive`.

### Credentials
- `POST /api/v1/credentials/issue` — Issue signed credential (`ISSUER`, idempotency-safe).
- `GET /api/v1/credentials` — Role-scoped list (`ADMIN` all, `ISSUER` own issued, `HOLDER` own).
- `GET /api/v1/credentials/:id`, `GET /api/v1/credentials/:id/status`.
- `GET /api/v1/credentials/:id/download` — Download certificate PDF (`ADMIN`, `ISSUER` own, `HOLDER` own).
- `POST /api/v1/credentials/:id/retry-delivery` (`ISSUER` own).
- `POST /api/v1/credentials/:id/revoke` (`ISSUER` own, when supported).

### Holder Wallet (`HOLDER` only)
- `GET /api/v1/holder/credentials`, `GET /api/v1/holder/credentials/:id`.
- `POST /api/v1/holder/credentials/:id/share` — Generate high-entropy QR/deep-link share.
- `GET /api/v1/holder/shares`, `DELETE /api/v1/holder/shares/:id`.

### Verification (`VERIFIER` / `ADMIN`)
- `POST /api/v1/verification/qr`, `POST /api/v1/verification/link`, `POST /api/v1/verification/presentation` (`VERIFIER`).
- `GET /api/v1/verification/history` (`VERIFIER` own history).
- `GET /api/v1/verification/:id` (`ADMIN` or owning `VERIFIER`).

### Logs, Dashboards, Blockchain, Notifications & Health
- `GET /api/v1/logs/verification`, `GET /api/v1/logs/failed-verifications`, `GET /api/v1/logs/failed-verifications/export`, `GET /api/v1/logs/failed-verifications/:id`, `GET /api/v1/logs/audit` (`ADMIN`).
- `GET /api/v1/dashboard/admin|issuer|holder|verifier`.
- `GET /api/v1/blockchain/status`, `GET /api/v1/blockchain/records`, `GET /api/v1/blockchain/records/:id`.
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/read-all`, `PATCH /api/v1/notifications/:id/read`.
- `GET /api/v1/health`, `GET /api/v1/health/readiness`.
