# CertVerify System Architecture

## Three-Tier Modular Architecture

CertVerify separates presentation, business logic/authorization, persistence, and decentralized credential operations across three tiers:

1. **Presentation Tier (`frontend/`)**: React.js (Vite) + Tailwind CSS SPA implementing the Professional Blue theme, public portal, split-screen passwordless login, and isolated role portals for Admin, Issuer, Holder, and Verifier.
2. **Application & Security Tier (`backend/`)**: Node.js + Express.js REST API under `/api/v1` with centralized RBAC (`src/config/permissions.js`, `src/middleware/authMiddleware.js`), Zod request validation (`src/validators/schemas.js`), session-bound CSRF protection, rate limiting, PDF generation (`pdfkit`), and QR generation (`qrcode`).
3. **Persistence & Decentralized Identity Tier (`database/`, `backend/src/services/blockchain/`)**:
   - **PostgreSQL**: Stores users, roles, institutions, student profiles, versioned certificate templates, credential metadata, sharing token hashes, verification logs, immutable failed verification logs, audit logs, and sessions.
   - **Hyperledger Indy / BCovrin Test Network via IDS Service (`idsService.js`)**: Resolves DIDs, anchors/references schemas and credential definitions, signs and verifies verifiable credentials and authentication presentations, and queries revocation registries where supported.

## Data Separation Principle

- **On-Ledger (BCovrin)**: Public trust anchors only — Issuer DIDs, Schema IDs, Credential Definition IDs, and revocation registry references. Zero student PII on-ledger.
- **Off-Ledger (PostgreSQL)**: Institutional metadata, academic records, credential claims, hashed session/challenge/sharing tokens, and immutable audit trails.
