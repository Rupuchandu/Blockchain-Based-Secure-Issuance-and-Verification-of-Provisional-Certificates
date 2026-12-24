# BCovrin & Hyperledger Indy Integration

## Overview

`backend/src/services/blockchain/idsService.js` encapsulates all communication with the Hyperledger Indy / IDS credential infrastructure and the BCovrin Test Network (`http://test.bcovrin.vonx.io`).

## Modes

### 1. Real Mode (`CREDENTIAL_INTEGRATION_MODE=real`)
Mandatory when `NODE_ENV=production`. Requires:
- `IDS_API_BASE_URL` — Base URL of your Hyperledger Indy / Aries / IDS REST agent.
- `IDS_API_KEY` — Scoped API key sent as an `Authorization: Bearer` credential.
- `IDS_ISSUER_DID` — Enrolled institutional Issuer DID on BCovrin Test Network.
- `IDS_WALLET_REFERENCE` — Managed wallet reference inside the IDS service.
- `IDS_SCHEMA_ID` and `IDS_CREDENTIAL_DEFINITION_ID` — IDs returned by the one-time schema and
  credential-definition setup described in the e-IDStack API Guide. The credential definition
  must set `supportRevocation` to `false`.
- `BCOVRIN_LEDGER_URL` — BCovrin ledger URL (default `http://test.bcovrin.vonx.io`).

If the IDS agent or BCovrin ledger is unreachable or misconfigured, `IdsBlockchainService` refuses to fall back to simulation and raises `ServiceUnavailableError` (HTTP `503` / `VERIFICATION_UNAVAILABLE`).

## e-IDStack API Guide flow

The backend uses `GET /whoami` for the IDS connectivity check, `POST /issuance/oob-offer` for
credential delivery, and `GET /issuance/offerStatus?credentialExchangeId=...` to track wallet
acceptance. Issuers can display the returned wallet URL as a QR code from the credential list.

The application never creates schemas or credential definitions at startup because the guide says
these resources are immutable. Provision them once in e-IDStack, then configure the returned IDs.
The Provisional Academic Certificate schema must contain these string attributes:
`credentialIdentifier`, `issuerDid`, `holderDid`, `institutionName`, `studentName`, `rollNumber`,
`registrationNumber`, `degree`, `branch`, `academicYear`, `graduationYear`, `cgpa`, `issuedAt`,
`expiresAt`, `remarks`, `issuerName`, and `issuerDesignation`.

Verifier wallet checks use `POST /verification/createproofRequest` and poll
`GET /verification/proofStatus?proofRecordId=...`. A result is accepted only when the status is
complete and both `verified` and `issuerTrusted` are `true`. The holder scans the proof-request QR
with their wallet. The API Guide does not document remote revocation, so real-mode revocation is
reported as unsupported and is not recorded as successful.

### 2. Development Simulated Mode (`CREDENTIAL_INTEGRATION_MODE=development_mock`)
Allowed ONLY when `NODE_ENV !== 'production'`. Uses deterministic RFC 8410 Ed25519 keypairs derived from `SESSION_SECRET` and the entity DID so issued credentials remain cryptographically verifiable across local server restarts, while rejecting any mismatched or forged `publicKeyPem`. All outputs are explicitly tagged `simulated: true` and `operation_status: 'SIMULATED'`, and simulated operations are never represented as real BCovrin ledger transactions.

<<<<<<< HEAD
## Validation status

Automated tests mock IDS HTTP responses and do not send credentials or requests to e-IDStack.
Live connectivity and ledger writes have not been tested; they require the environment variables
above and a schema/credential definition provisioned in the e-IDStack tenant.
=======
## External Integration Prerequisites
- No external IDS REST agent URL or `IDS_API_KEY` is configured in this local development workspace.
- Live BCovrin ledger writes require configuring the environment variables above against an active Hyperledger Indy / Aries-compatible IDS agent.
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
