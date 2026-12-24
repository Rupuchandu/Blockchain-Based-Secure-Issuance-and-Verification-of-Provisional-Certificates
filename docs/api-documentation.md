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
- `POST /api/v1/auth/qr/challenge` — Start a short-lived sign-in request bound to an enrolled email and role; returns separate one-time mobile and desktop-poll tokens.
- `POST /api/v1/auth/qr/mobile/request` — Retrieve the IDS proof request for a scanned mobile token.
- `POST /api/v1/auth/qr/mobile/verify` — Verify the signed wallet presentation and ensure its DID matches the selected active account.
- `POST /api/v1/auth/qr/mobile/approve` — Confirm the verified account on mobile; only then can the desktop poll create a session.
- `POST /api/v1/auth/qr/mobile/reject`, `POST /api/v1/auth/qr/cancel` — Decline or cancel a pending request.
- `POST /api/v1/auth/qr/poll` — Poll a desktop request; issues its HTTP-only session cookie only after mobile proof and approval.
- `GET /api/v1/auth/session` — Return the active session and rotate CSRF token, or `{ "authenticated": false }` when signed out.
- `GET /api/v1/auth/profile` — Return authenticated user's profile.
- `POST /api/v1/auth/logout` — Revoke server-side session and clear cookie.
- `POST /api/v1/auth/dev-wallet-sign` — Mounted ONLY when `NODE_ENV !== 'production'` and `CREDENTIAL_INTEGRATION_MODE=development_mock`.

<<<<<<< HEAD
The QR contains only a high-entropy, short-lived mobile token—not account claims or personal details. Mobile account details are returned only after the wallet proof's DID and selected role match the enrolled user.

### Users, Roles & Institution (Admin / Authorized)
- `GET /api/v1/users` — Paginated user list with search, role, and status filters (`ADMIN`).
=======
### Users, Roles, Student Profiles & Institutions
- `GET /api/v1/users` — Paginated user list with `search`, `role`, `status`, `sortBy`, `sortDir` (`ADMIN`).
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
- `POST /api/v1/users` — Enroll user and optional student academic profile (`ADMIN`).
- `POST /api/v1/users/bulk/validate` — Validate role-specific user rows and report valid, duplicate, and invalid records (`ADMIN`; up to 500 rows).
- `POST /api/v1/users/bulk` — Register valid role-specific user rows atomically while skipping duplicates and invalid records (`ADMIN`; up to 500 rows).
- `DELETE /api/v1/users/:id` — Archive a user and revoke their sessions without deleting credential or audit history (`ADMIN`).
- `GET /api/v1/users/roles` — List roles and user counts (`ADMIN`).
- `GET /api/v1/users/holders` — List active student holders (`ADMIN`, `ISSUER`).
- `GET /api/v1/users/institutions` — List institutions (`ADMIN`, `ISSUER`).
- `GET /api/v1/users/institution` — Read current institution settings (`ADMIN`, `ISSUER`).
- `PATCH /api/v1/users/institution` — Update institution metadata (`ADMIN`).
- `GET /api/v1/users/:id`, `PATCH /api/v1/users/:id` (`ADMIN`).
- `PATCH /api/v1/users/:id/role`, `PATCH /api/v1/users/:id/status` (`ADMIN`).
- `PUT /api/v1/users/:id/student-profile` — Create/update academic profile for a `HOLDER` user (`ADMIN`).

### Certificate Templates (`ISSUER` only)
- `POST /api/v1/templates/assets` — Legacy issuer-authorized PNG/JPEG asset upload (up to 2 MB); uploaded backgrounds are no longer used in template previews or generated PDFs.
- `GET /api/v1/templates`, `POST /api/v1/templates`, `GET /api/v1/templates/:id`, `PUT /api/v1/templates/:id`, `POST /api/v1/templates/:id/duplicate`, `PATCH /api/v1/templates/:id/archive`.
<<<<<<< HEAD
- Template configuration is versioned as JSONB and stores institutional branding and certificate content. Issued credentials retain an immutable template snapshot.

### Credentials
- `POST /api/v1/credentials/bulk/validate` — Validate up to 100 records against active Holder accounts and existing certificates (`ISSUER`).
- `POST /api/v1/credentials/issue` — Issue a signed credential (`ISSUER`, idempotency-safe); an active matching Holder/template/academic record returns `409` rather than creating a duplicate.
- Certificate claims can include `fatherName`, `motherName`, `hallTicketNumber`, `aadhaarLastFour` (four digits only), `examMonthYear`, and `classification`. No full Aadhaar number is requested or stored.
- Bulk issuance sends validated rows through the same issue endpoint individually so each IDS offer, delivery result, and failure is recorded independently.
- `GET /api/v1/credentials` — Role-scoped list (`ADMIN` all, `ISSUER` own issued, `HOLDER` own).
=======
- `DELETE /api/v1/templates/:id` — Deletes an unused template (`409 TEMPLATE_IN_USE` if any credential references it).

### Credentials
- `POST /api/v1/credentials/issue` — Issue signed credential (`ISSUER`, idempotency-safe & transactional).
- `GET /api/v1/credentials` — Role-scoped list with `search`, `status`, `deliveryStatus`, `sortBy`, `sortDir` (`ADMIN` all, `ISSUER` own issued, `HOLDER` own).
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
- `GET /api/v1/credentials/:id`, `GET /api/v1/credentials/:id/status`.
- `GET /api/v1/credentials/:id/download` — Download certificate PDF (`ADMIN`, `ISSUER` own, `HOLDER` own).
- `POST /api/v1/credentials/:id/retry-delivery` and `GET /api/v1/credentials/:id/offer-status` (`ISSUER` own). Real mode checks the e-IDStack OOB offer; it does not mark a wallet offer delivered without an upstream status.
- `POST /api/v1/credentials/:id/revoke` — Revoke a credential when the configured integration supports it (`ADMIN`, `ISSUER` own). The e-IDStack API Guide does not support remote revocation.

### Holder Wallet (`HOLDER` only)
- `GET /api/v1/holder/credentials`, `GET /api/v1/holder/credentials/:id`.
- `POST /api/v1/holder/credentials/:id/share` — Generate high-entropy QR/deep-link share.
- `GET /api/v1/holder/shares`, `DELETE /api/v1/holder/shares/:id`.
- `DELETE /api/v1/notifications/:id` — Archive the authenticated user's notification without deleting its record.

### Verification (`VERIFIER` / `ADMIN`)
- `POST /api/v1/verification/qr`, `POST /api/v1/verification/link`, `POST /api/v1/verification/presentation` (`VERIFIER`).
- `POST /api/v1/verification/proof-requests` and `GET /api/v1/verification/proof-requests/:id/status` (`VERIFIER`). Real mode returns a wallet QR and accepts only complete proofs with `verified` and `issuerTrusted` both true.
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
