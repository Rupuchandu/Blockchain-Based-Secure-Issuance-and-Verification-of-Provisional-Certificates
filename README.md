# Blockchain-Based Secure Issuance and Verification of Provisional Certificates

A full-stack academic credential platform (**CertVerify / ProCertify**) that enables educational institutions to author reusable certificate templates, generate print-ready one-page A4 provisional certificate PDFs with Code 128B barcodes and verification QR codes, issue digitally signed Verifiable Credentials (VCs), allow students to securely download and share credentials, and empower employers and universities to verify authenticity using Decentralized Identifiers (DIDs), Hyperledger Indy, and the BCovrin Test Network.

---

## Key Features

- **Passwordless DID/VC Authentication**: Single-use 5-minute cryptographic challenges (`SHA-256` hashed, replay-protected), Ed25519 proof verification, `HttpOnly` session cookies, and session-bound `X-CSRF-Token` rotation.
- **Strict Server-Side RBAC (4 Roles)**: Dedicated portals and enforced permissions for **Admin**, **Issuer**, **Holder**, and **Verifier**.
- **Provisional Certificate PDF Generation (`PC-Sample.pdf` Layout)**:
  - Single-page A4 portrait, print-friendly double-line formal border with selectable text via `pdfkit`.
  - Dynamic institution header (logo, single-line uppercase institution name, `(AUTONOMOUS)`, accreditation line, address & pincode, university emblem).
  - Sequential collision-resistant `PC No.` (`pc_number_seq`), pure-JS vector **Code 128B barcode**, student photo slot, Hall Ticket No., and **masked Aadhaar** (`XXXX-XXXX-1234` only — raw Aadhaar is never stored).
  - Grammar-aware academic narrative (`Mr./Son/he`, `Ms./Daughter/she`, or neutral wording), medium of instruction, issue date (`DD/MM/YYYY`), CoE/Principal signatures, official seals, SHA-256 audit line, and **privacy-safe QR code** (encodes only the verification URL).
  - Saved PDFs are integrity-checked against `credentials.pdf_sha256_hash` on download.
- **Versioned Certificate Templates**: JSONB-backed templates with preview (including inline watermarked PDF preview), duplicate, archive, and safe delete for unused templates only. Issued credentials retain immutable `template_snapshot` and `template_version` records.
- **Idempotent Credential Issuance & Delivery**: Transactional issuance with idempotency keys, delivery retry, revocation support, and in-app notifications.
- **Holder Wallet & Sharing**: High-entropy expiring QR codes and deep links (only `SHA-256` token hashes stored in PostgreSQL) with instant revocation.
- **6-Step Cryptographic Verification**: QR code, deep link, and credential presentation verification returning `VALID`, `INVALID_TAMPERED`, `INVALID_EXPIRED`, `INVALID_REVOKED`, `INVALID_NOT_FOUND`, `INVALID_UNTRUSTED_ISSUER`, `INVALID_INVALID_PROOF`, or `VERIFICATION_UNAVAILABLE`.
- **Immutable Audit & Failed Verification Logging**: Append-only PostgreSQL triggers (`trg_audit_logs_immutable`, `trg_failed_verification_logs_immutable`) protect logs against `UPDATE`/`DELETE`, with search, filters, repeated-failure alerts, and CSV export.
- **Database-Driven Dashboards**: Live PostgreSQL analytics across Admin, Issuer, Holder, and Verifier dashboards.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 3, React Router 7, `qrcode`, `jsqr` |
| **Backend** | Node.js (`>=20`), Express.js 4 (CommonJS REST API under `/api/v1`) |
| **Database** | PostgreSQL (`>=15`, verified on PostgreSQL 18), `pg` pool (UTC session mode), versioned SQL migrations |
| **Blockchain & Identity** | BCovrin Test Network, Hyperledger Indy / IDS API adapter (`idsService.js`), DIDs, Verifiable Credentials |
| **Security & Documents** | Node.js `crypto` (SHA-256, Ed25519, CSPRNG), `helmet`, `cors`, `express-rate-limit`, `zod`, `pdfkit`, `qrcode`, pure-JS Code 128B (`backend/src/utils/barcode.js`) |

---

## User Roles & Permissions

| Role | Capabilities |
| --- | --- |
| **ADMIN** | Manage users, assign roles, activate/deactivate accounts, manage institution details & official image assets (logos, signatures, seals), monitor certificates, view verification/failed-verification/audit logs, export CSV reports, view analytics, monitor BCovrin status. Cannot create templates or issue credentials. |
| **ISSUER** | Create, edit, preview (inline PDF), duplicate, archive, and delete unused templates; issue provisional certificates with idempotency; manage deliveries; revoke issued credentials. |
| **HOLDER** | View personal certificates, download issued PDFs, generate and revoke expiring QR codes and deep links, view sharing history. |
| **VERIFIER** | Scan QR codes (camera/image/payload), verify deep links and presentations, inspect 6-step verification results, view personal verification history. |

---

## Project Structure

```text
├── frontend/                   # React + Vite + Tailwind CSS SPA
│   └── src/
│       ├── components/         # CertificatePreview, charts, DataTable, modals, icons
│       ├── context/            # AuthContext (session restore + CSRF management)
│       ├── layouts/            # DashboardLayout (active-tab routing), PublicLayout
│       ├── pages/              # admin/, auth/, common/, holder/, issuer/, public/, verifier/
│       ├── routes/             # ProtectedRoute (RBAC)
│       └── services/           # api.js (cookie + CSRF fetch wrapper)
├── backend/                    # Express.js REST API (CommonJS)
│   ├── src/
│   │   ├── config/             # env.js, db.js, migrate.js, seed.js, permissions.js
│   │   ├── controllers/        # HTTP handlers
│   │   ├── middleware/         # authMiddleware.js, errorHandler.js
│   │   ├── repositories/       # Parameterized PostgreSQL queries & transactions
│   │   ├── routes/             # /api/v1/* Express routers
│   │   ├── services/           # auth/, blockchain/idsService.js, credentials/, verification/
│   │   ├── utils/              # crypto.js, barcode.js, pagination.js, errors.js, response.js
│   │   └── validators/         # Zod request schemas
│   ├── storage/certificates/   # Gitignored generated provisional certificate PDFs
│   └── tests/                  # securityAndCrypto.test.js, apiIntegration.test.js, livePostgresSmoke.js
├── database/
│   ├── migrations/             # 001_initial_schema .. 004_provisional_certificate_sample_fields
│   ├── seeds/                  # 001_roles.sql, 002_dev_data.sql (dev-only)
│   ├── schema.sql              # Reference schema pointer
│   └── README.md               # DB setup, migrations, backup/restore guide
├── docs/                       # architecture, api-documentation, database-design (ER), blockchain-integration, security, testing, deployment
└── package.json                # Root workspace scripts
```

---

## Database Schema Summary

PostgreSQL database `certverify` contains **14 core tables** plus `schema_migrations` and sequence `pc_number_seq`:

- **Identity & Access**: `roles`, `users`, `institutions`, `student_profiles`, `authentication_challenges`, `sessions`
- **Templates & Credentials**: `certificate_templates`, `credentials`, `blockchain_records`, `credential_shares`
- **Verification & Auditing**: `verification_logs`, `failed_verification_logs` (immutable), `audit_logs` (immutable), `notifications`

Versioned migrations in `database/migrations/` (tracked automatically in `schema_migrations`):
1. `001_initial_schema.sql` — All 14 core tables, constraints, indexes, and append-only triggers.
2. `002_fix_utc_defaults.sql` — Exact UTC `TIMESTAMPTZ` defaults (`NOW()`).
3. `003_supporting_columns.sql` — `sessions.last_activity_at`, `notifications.read_at`, and lookup indexes.
4. `004_provisional_certificate_sample_fields.sql` — `pc_number_seq`, institutional header/asset columns, student PC fields (masked Aadhaar, parent names, gender, photo, exam details), and credential PDF hash/storage/barcode columns.

Full ER diagram and column reference: [docs/database-design.md](docs/database-design.md).

---

## Local Setup & Execution (Windows PowerShell)

### Prerequisites
- Node.js `>= 20.0.0` (verified on `v22.23.5`)
- PostgreSQL `>= 15` (verified on PostgreSQL `18`)

### 1. Install Dependencies
```powershell
npm run install:all
```

### 2. Create PostgreSQL Role & Database (One-Time Superuser Step)
```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -p 5432 -c "CREATE USER certverify_app WITH PASSWORD 'your_strong_password';"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -p 5432 -c "CREATE DATABASE certverify OWNER certverify_app;"
```

### 3. Configure Environment Variables
- Copy `backend/.env.example` to `backend/.env` and set:
  - `DATABASE_URL=postgresql://certverify_app:your_strong_password@localhost:5432/certverify`
  - `SESSION_SECRET` (at least 32 cryptographically random characters)
  - `FRONTEND_URL=http://localhost:5173`
  - `CREDENTIAL_INTEGRATION_MODE=development_mock` (for local dev) or `real` (with IDS/BCovrin credentials)
- Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000/api/v1`).

### 4. Run Migrations & Seeds
```powershell
npm run db:migrate
npm run db:seed
# Development-only sample institution, accounts, student profiles, and template:
npm run db:seed:dev
```

<<<<<<< HEAD
For the first Admin account, configure `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`,
`BOOTSTRAP_ADMIN_DID`, `BOOTSTRAP_INSTITUTION_NAME`, and `BOOTSTRAP_INSTITUTION_CODE`
in `backend/.env` before running `db:seed`. The Admin DID must belong to the administrator's
wallet; there is no default Admin login. After signing in, enroll Issuer, Holder, and Verifier
accounts from **Admin → Users & Roles**, including each user's enrolled DID. A student identity
uses the application role `HOLDER`.

If sign-in reports that the email and role do not match, confirm the account exists, is active,
and has the same DID as the wallet being used. For the initial Admin, run the migration and seed
commands from the `backend` directory after checking the bootstrap values. Do not select Admin
for a Holder identity or change a user's role merely to bypass identity matching.

4. **Start development servers**:
```bash
=======
*(All migration and seed commands are idempotent. `db:seed:dev` refuses to run when `NODE_ENV=production`.)*

### 5. Start the Application
```powershell
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:frontend
```

<<<<<<< HEAD
Sign-in uses the original role selection and single-use signed challenge flow. Scan the challenge
QR with the enrolled wallet, then submit its signed Verifiable Presentation for verification.
For local development, set `AUTH_INTEGRATION_MODE=development_mock` to enable the optional
development wallet signer on the login page without changing `CREDENTIAL_INTEGRATION_MODE`.
Simulated authentication is rejected in production. The development signer requires the enrolled
user email for the selected role; for the configured Admin account, use the bootstrap Admin email.

### e-IDStack API Guide configuration

Real issuance uses the guide's `POST /issuance/oob-offer` flow and sends the API key only as
`Authorization: Bearer ...`. Provision the Provisional Academic Certificate schema and its
credential definition once, then set the returned IDs as `IDS_SCHEMA_ID` and
`IDS_CREDENTIAL_DEFINITION_ID` in `backend/.env`. The credential definition must use
`supportRevocation: false`; schema and credential-definition IDs are immutable, so do not create
them automatically during application startup. To provision them deliberately, run
`npm --prefix backend run ids:setup`; it displays an irreversible-action prompt and prints the IDs
to add to `backend/.env`. `GET /whoami` is used for the API connectivity check. The guide's
proof-request flow requires an interactive wallet response; it is not the same as ProCertify's
login proof flow. The guide does not support remote revocation, so real-mode revocation requests
are rejected rather than reported as successful.

5. **Run tests and production build**:
```bash
=======
- Health check: `http://localhost:5000/api/v1/health`
- Readiness check (DB + blockchain status): `http://localhost:5000/api/v1/health/readiness`

---

## Development Login Accounts (`db:seed:dev`)

At `http://localhost:5173/login`, select the portal role → click **Authenticate with Credential** → use the **Development Wallet Helper** → click **Verify & Sign In**:

| Role | Email | Notes |
| --- | --- | --- |
| **ADMIN** | `admin@nit.edu` | Institution & asset settings, users, logs, analytics |
| **ISSUER** | `issuer@nit.edu` | Templates, PDF preview, certificate issuance, revocation |
| **HOLDER** | `aarav.patel@nit.edu` | Student 1 (`2022CS1042`, CSE, CGPA `9.18`) |
| **HOLDER** | `sneha.reddy@nit.edu` | Student 2 (`2022EC1087`, ECE, CGPA `8.92`) |
| **VERIFIER** | `verifier@techcorp.example` | QR, deep link & presentation verification |

---

## Institutional Assets & Live BCovrin / IDS Configuration

### Uploading Official Certificate Assets
Log in as **Admin** → **Settings** to configure your institution's exact name, autonomous status, accreditation line, address, pincode, affiliated university, and upload authorized PNG/JPEG assets (`<= 1 MB` each):
- College Logo (upper-left)
- University / Institution Emblem (upper-right)
- Controller of Examinations Signature
- Principal Signature
- Official Seal (left) & CoE Stamp (right)

Unuploaded assets render as clearly labeled dashed placeholders so no official seal or signature is ever fabricated.

### Switching to Live BCovrin / Hyperledger Indy (`CREDENTIAL_INTEGRATION_MODE=real`)
Set in `backend/.env` (mandatory when `NODE_ENV=production`; simulated fallback is strictly rejected):
```env
CREDENTIAL_INTEGRATION_MODE=real
BCOVRIN_NETWORK=testnet
BCOVRIN_LEDGER_URL=http://test.bcovrin.vonx.io
IDS_API_BASE_URL=<your-ids-agent-url>
IDS_API_KEY=<your-ids-api-key>
IDS_ISSUER_DID=<your-enrolled-issuer-did>
IDS_WALLET_REFERENCE=<your-wallet-id>
```

---

## Testing & Build Commands

```powershell
# Automated unit & API integration tests (17/17 passing)
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
npm test

# Live PostgreSQL end-to-end smoke test
node backend/tests/livePostgresSmoke.js

# Frontend production build (Vite)
npm run build
```

---

## Documentation Index

- [Architecture](docs/architecture.md)
- [REST API Documentation & Frontend Mapping](docs/api-documentation.md)
- [PostgreSQL Database Design & ER Diagram](docs/database-design.md)
- [Database Setup, Migrations & Backup Guide](database/README.md)
- [BCovrin & Hyperledger Indy Integration](docs/blockchain-integration.md)
- [Security Architecture](docs/security.md)
- [Testing Guide](docs/testing.md)
- [Deployment Guide](docs/deployment.md)

---

## Troubleshooting

- **`database "certverify" does not exist` / `CREATEDB` privilege error**: Create the database once using the `postgres` superuser SQL command in Step 2 above, then re-run `npm run db:migrate`.
- **Database connection refused**: Confirm the PostgreSQL service is running on port `5432` and `DATABASE_URL` in `backend/.env` matches your credentials.
- **Verification Unavailable (`503`)**: In `real` mode, confirm `IDS_API_BASE_URL` is reachable and `http://test.bcovrin.vonx.io/genesis` responds.
- **CSRF Invalid (`403`)**: Ensure browser cookies are enabled and `FRONTEND_URL` in `backend/.env` matches the exact frontend origin (`http://localhost:5173`).
