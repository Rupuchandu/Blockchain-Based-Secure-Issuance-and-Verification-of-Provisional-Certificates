# CertVerify — Blockchain-Based Secure Issuance and Verification of Provisional Certificates

## Project Overview

CertVerify is a full-stack academic credential platform enabling educational institutions to create reusable certificate templates, issue digitally signed provisional certificates, allow graduating students to download and share credentials securely, and empower employers and universities to verify credentials using the BCovrin Test Network, Hyperledger Indy, Decentralized Identifiers (DIDs), and Verifiable Credentials (VCs).

## Objectives

- Prevent provisional certificate forgery and unauthorized academic record tampering.
- Replace password logins with VC-based cryptographic challenge-response authentication.
- Enforce strict server-side Role-Based Access Control across Admin, Issuer, Holder, and Verifier roles.
- Support instant QR code and deep link verification with automatic failed verification logging.

## Approved Technology Stack

- **Frontend**: React.js, Tailwind CSS, JavaScript, HTML, CSS (`Vite`, `react-router-dom`, `qrcode`, `jsqr`)
- **Backend**: Node.js, Express.js REST API (`/api/v1`)
- **Database**: PostgreSQL with parameterized SQL (`pg`), migrations, seeds, constraints, and immutability triggers
- **Blockchain & Identity**: BCovrin Test Network, Hyperledger Indy, IDS SDK/API adapter, DIDs, Verifiable Credentials
- **Security & Documents**: Node.js `crypto` (SHA-256, Ed25519, CSPRNG), `helmet`, `cors`, `express-rate-limit`, `zod`, `pdfkit`, `qrcode`

## System Architecture

See [docs/architecture.md](docs/architecture.md), [docs/api-documentation.md](docs/api-documentation.md), [docs/database-design.md](docs/database-design.md), [docs/blockchain-integration.md](docs/blockchain-integration.md), and [docs/security.md](docs/security.md).

## User Roles

- **Admin**: User & role management, certificate monitoring, verification & failure logs, BCovrin status, institutional settings. Cannot issue credentials or create templates.
- **Issuer**: Template authoring & versioning, student credential issuance, delivery retry, revocation management.
- **Holder**: View issued credentials, download certificate PDFs, generate & revoke high-entropy QR codes / deep links.
- **Verifier**: Scan QR codes, validate deep links, inspect 6-step cryptographic verification results, view own verification history.

## Project Folder Structure

```text
├── frontend/          # React + Tailwind CSS SPA
├── backend/           # Express.js REST API, RBAC, services, tests
├── database/          # PostgreSQL migrations, schema, seeds
├── docs/              # Architecture, API, DB, security, testing, deployment docs
├── package.json       # Root workspace scripts
└── README.md
```

## Prerequisites

- Node.js `>= 20.0.0` (verified on `v24.19.0`)
- PostgreSQL `>= 15`
- (Production) Active Hyperledger Indy / IDS API endpoint & BCovrin Test Network connectivity

## Installation & Setup

1. **Install dependencies**:
```bash
npm run install:all
```

2. **Configure environment files**:
   - Copy `backend/.env.example` to `backend/.env` and update `DATABASE_URL`, `SESSION_SECRET`, and IDS/BCovrin settings.
   - Copy `frontend/.env.example` to `frontend/.env`.

3. **PostgreSQL setup & migrations**:
```bash
npm run db:migrate
npm run db:seed
# Optional development-only sample accounts and template:
npm run db:seed:dev
```

4. **Start development servers**:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:frontend
```

5. **Run tests and production build**:
```bash
npm test
npm run build
```

## IDS SDK/API & BCovrin Configuration

Set the following in `backend/.env` for live BCovrin integration:
- `CREDENTIAL_INTEGRATION_MODE=real`
- `BCOVRIN_NETWORK=testnet`
- `BCOVRIN_LEDGER_URL=http://test.bcovrin.vonx.io`
- `IDS_API_BASE_URL=<your-ids-agent-url>`
- `IDS_API_KEY=<your-ids-api-key>`
- `IDS_ISSUER_DID=<your-enrolled-issuer-did>`
- `IDS_WALLET_REFERENCE=<your-wallet-id>`

In development (`NODE_ENV=development`), setting `CREDENTIAL_INTEGRATION_MODE=development_mock` enables an explicit Ed25519 simulated adapter labeled `simulated: true` in API responses and UI badges. Production mode (`NODE_ENV=production`) strictly rejects simulated fallback.

## Known Limitations & Environment Notes

- **Live PostgreSQL Verified**: Migrations (`001_initial_schema`, `002_fix_utc_defaults`, `003_supporting_columns`), idempotent seeding, RBAC, dashboards, verification, and immutability triggers are verified live against PostgreSQL 18 (`certverify`).
- **Live IDS Endpoint**: No external IDS agent URL or `IDS_API_KEY` is configured in this workspace yet, so local development runs in explicit `development_mock` mode (`simulated: true`) until the IDS environment variables above are supplied.
- **PDF Signing**: Downloaded PDFs are human-readable representations containing an embedded verification QR code and canonical SHA-256 digest; authoritative cryptographic verification relies on the digital Verifiable Credential.

## Troubleshooting

- **Database connection refused**: Verify PostgreSQL service is running and `DATABASE_URL` in `backend/.env` matches your database user, password, port, and database name.
- **Verification Unavailable (503)**: In `real` mode, confirm `IDS_API_BASE_URL` is reachable and BCovrin ledger (`/genesis`) responds.
- **CSRF Invalid (403)**: Ensure cookies are enabled and `FRONTEND_URL` matches the exact browser origin.

## Team Responsibilities

- **Frontend Module (`frontend/`)**: UI/UX components, Tailwind design system, role dashboards, QR scanner.
- **Backend API & Security (`backend/src/controllers`, `routes`, `middleware`)**: REST endpoints, RBAC, CSRF, validation.
- **Database Layer (`database/`, `backend/src/repositories`)**: PostgreSQL schema, migrations, parameterized queries, transactions.
- **Blockchain & Verification (`backend/src/services/blockchain`, `verification`, `credentials`)**: BCovrin/IDS adapter, SHA-256 canonicalization, PDF export, failure logging.
