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

### Users, Roles, Student Profiles & Institutions
- `GET /api/v1/users` — Paginated user list with `search`, `role`, `status`, `sortBy`, `sortDir` (`ADMIN`).
- `POST /api/v1/users` — Enroll user and optional student academic profile (`ADMIN`).
- `GET /api/v1/users/roles` — List roles and user counts (`ADMIN`).
- `GET /api/v1/users/holders` — List active student holders (`ADMIN`, `ISSUER`).
- `GET /api/v1/users/institutions` — List institutions (`ADMIN`, `ISSUER`).
- `GET /api/v1/users/institution` — Read current institution settings (`ADMIN`, `ISSUER`).
- `PATCH /api/v1/users/institution` — Update institution metadata (`ADMIN`).
- `GET /api/v1/users/:id`, `PATCH /api/v1/users/:id` (`ADMIN`).
- `PATCH /api/v1/users/:id/role`, `PATCH /api/v1/users/:id/status` (`ADMIN`).
- `PUT /api/v1/users/:id/student-profile` — Create/update academic profile for a `HOLDER` user (`ADMIN`).

### Certificate Templates (`ISSUER` only)
- `GET /api/v1/templates`, `POST /api/v1/templates`, `GET /api/v1/templates/:id`, `PUT /api/v1/templates/:id`, `POST /api/v1/templates/:id/duplicate`, `PATCH /api/v1/templates/:id/archive`.
- `DELETE /api/v1/templates/:id` — Deletes an unused template (`409 TEMPLATE_IN_USE` if any credential references it).

### Credentials
- `POST /api/v1/credentials/issue` — Issue signed credential (`ISSUER`, idempotency-safe & transactional).
- `GET /api/v1/credentials` — Role-scoped list with `search`, `status`, `deliveryStatus`, `sortBy`, `sortDir` (`ADMIN` all, `ISSUER` own issued, `HOLDER` own).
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

## Frontend-to-Backend API Mapping

| Frontend Page / Context | Method | Endpoint | Controller | Tables Involved |
| --- | --- | --- | --- | --- |
| `AuthContext.jsx` | `GET` | `/api/v1/auth/session` | `authController.getSession` | `sessions`, `users`, `roles` |
| `AuthContext.jsx` | `GET` | `/api/v1/health` | `healthController.getHealth` | — |
| `AuthContext.jsx` | `POST` | `/api/v1/auth/logout` | `authController.logout` | `sessions`, `audit_logs` |
| `LoginPage.jsx` | `POST` | `/api/v1/auth/challenge` | `authController.createChallenge` | `authentication_challenges` |
| `LoginPage.jsx` | `POST` | `/api/v1/auth/dev-wallet-sign` | `authController.devWalletSign` | `users`, `roles` |
| `LoginPage.jsx` | `POST` | `/api/v1/auth/verify-proof` | `authController.verifyProof` | `authentication_challenges`, `users`, `sessions`, `audit_logs` |
| `ProfilePage.jsx` | `GET` | `/api/v1/auth/profile` | `authController.getProfile` | `users`, `roles`, `institutions` |
| `DashboardLayout.jsx` / `NotificationsPage.jsx` | `GET` / `PATCH` | `/api/v1/notifications`, `/:id/read`, `/read-all` | `notificationController` | `notifications` |
| `AdminDashboard.jsx` | `GET` | `/api/v1/dashboard/admin` | `dashboardController.getAdminDashboard` | `credentials`, `verification_logs`, `failed_verification_logs`, `users`, `roles`, `institutions`, `certificate_templates`, `audit_logs`, `blockchain_records` |
| `AdminUsersPage.jsx` | `GET`/`POST`/`PATCH` | `/api/v1/users`, `/roles`, `/:id/role`, `/:id/status` | `userController` | `users`, `roles`, `student_profiles`, `sessions`, `audit_logs` |
| `AdminCertificatesPage.jsx` | `GET` | `/api/v1/credentials`, `/:id/download` | `credentialController` | `credentials`, `users`, `institutions`, `certificate_templates`, `audit_logs` |
| `AdminVerificationLogsPage.jsx` | `GET` | `/api/v1/logs/verification`, `/failed-verifications`, `/export` | `logController` | `verification_logs`, `failed_verification_logs`, `credentials`, `users`, `audit_logs` |
| `AdminNetworkPage.jsx` | `GET` | `/api/v1/blockchain/status`, `/records` | `blockchainController` | `blockchain_records`, `credentials` |
| `AdminAnalyticsPage.jsx` | `GET`/`PATCH` | `/api/v1/dashboard/admin`, `/logs/audit`, `/users/institution`, `/auth/profile` | `dashboardController`, `logController`, `userController`, `authController` | `audit_logs`, `institutions`, `users`, `credentials`, `verification_logs`, `failed_verification_logs` |
| `IssuerDashboard.jsx` | `GET` | `/api/v1/dashboard/issuer` | `dashboardController.getIssuerDashboard` | `credentials`, `certificate_templates` |
| `IssuerTemplatesPage.jsx` / `TemplateEditorPage.jsx` | `GET`/`POST`/`PUT`/`PATCH` | `/api/v1/templates`, `/:id`, `/:id/duplicate`, `/:id/archive` | `templateController` | `certificate_templates`, `institutions`, `audit_logs` |
| `IssueCertificatePage.jsx` | `GET`/`POST` | `/api/v1/templates?status=ACTIVE`, `/users/holders`, `/credentials/issue` | `templateController`, `userController`, `credentialController` | `certificate_templates`, `users`, `student_profiles`, `institutions`, `credentials`, `blockchain_records`, `notifications`, `audit_logs` |
| `IssuerCredentialsPage.jsx` | `GET`/`POST` | `/api/v1/credentials`, `/:id/download`, `/:id/retry-delivery`, `/:id/revoke` | `credentialController` | `credentials`, `blockchain_records`, `notifications`, `audit_logs` |
| `HolderDashboard.jsx` / `HolderCertificatesPage.jsx` | `GET`/`POST`/`DELETE` | `/api/v1/dashboard/holder`, `/holder/credentials`, `/:id/share`, `/holder/shares`, `/holder/shares/:id`, `/credentials/:id/download` | `dashboardController`, `holderController`, `credentialController` | `credentials`, `credential_shares`, `institutions`, `certificate_templates`, `audit_logs` |
| `VerifierDashboard.jsx` / `VerifierHistoryPage.jsx` | `GET` | `/api/v1/dashboard/verifier`, `/verification/history` | `dashboardController`, `verificationController` | `verification_logs`, `credentials`, `institutions` |
| `VerifierVerifyPage.jsx` | `POST` | `/api/v1/verification/qr`, `/link`, `/presentation` | `verificationController` | `credential_shares`, `credentials`, `blockchain_records`, `verification_logs`, `failed_verification_logs`, `audit_logs` |
| `CredentialDetailsPage.jsx` | `GET` | `/api/v1/credentials/:id`, `/:id/download` | `credentialController` | `credentials`, `users`, `institutions`, `certificate_templates`, `audit_logs` |
