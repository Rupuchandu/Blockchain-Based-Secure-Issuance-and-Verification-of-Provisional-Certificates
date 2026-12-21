# BCovrin & Hyperledger Indy Integration

## Overview

`backend/src/services/blockchain/idsService.js` encapsulates all communication with the Hyperledger Indy / IDS credential infrastructure and the BCovrin Test Network (`http://test.bcovrin.vonx.io`).

## Modes

### 1. Real Mode (`CREDENTIAL_INTEGRATION_MODE=real`)
Mandatory when `NODE_ENV=production`. Requires:
- `IDS_API_BASE_URL` — Base URL of your Hyperledger Indy / Aries / IDS REST agent.
- `IDS_API_KEY` — Scoped API key or bearer credential for the IDS agent.
- `IDS_ISSUER_DID` — Enrolled institutional Issuer DID on BCovrin Test Network.
- `IDS_WALLET_REFERENCE` — Managed wallet reference inside the IDS service.
- `BCOVRIN_LEDGER_URL` — BCovrin ledger URL (default `http://test.bcovrin.vonx.io`).

If the IDS agent or BCovrin ledger is unreachable or misconfigured, `IdsBlockchainService` refuses to fall back to simulation and raises `ServiceUnavailableError` (HTTP `503` / `VERIFICATION_UNAVAILABLE`).

### 2. Development Simulated Mode (`CREDENTIAL_INTEGRATION_MODE=development_mock`)
Allowed ONLY when `NODE_ENV !== 'production'`. Uses ephemeral Node.js `crypto` Ed25519 keypairs to sign and verify challenge presentations and issued credentials locally. All outputs are explicitly tagged `simulated: true`.

## Integration Prerequisites Blocked in Current Environment
- No external IDS SDK/API endpoint or `IDS_API_KEY` was present in the workspace.
- Live BCovrin ledger writes require configuring the environment variables above against an active IDS agent.
