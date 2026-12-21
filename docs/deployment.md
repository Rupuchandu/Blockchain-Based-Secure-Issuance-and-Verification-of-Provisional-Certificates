# Deployment Guide

## Prerequisites
- Node.js >= 20 LTS
- PostgreSQL 15+
- Configured Hyperledger Indy / IDS REST Agent connected to BCovrin Test Network (`http://test.bcovrin.vonx.io`)

## Production Checklist
1. Set `NODE_ENV=production` and `CREDENTIAL_INTEGRATION_MODE=real`.
2. Generate a strong random `SESSION_SECRET` (minimum 32 bytes).
3. Configure `DATABASE_URL`, `FRONTEND_URL`, `IDS_API_BASE_URL`, `IDS_API_KEY`, `IDS_ISSUER_DID`, and `IDS_WALLET_REFERENCE`.
4. Run `npm run db:migrate` and `npm run db:seed` (do **not** run `db:seed:dev` in production).
5. Build frontend static assets: `npm run build` (`frontend/dist/`).
6. Serve behind HTTPS reverse proxy (Nginx / Caddy / Cloud Load Balancer) forwarding cookies and `X-Forwarded-*` headers (`trust proxy` is enabled in Express).
