const crypto = require('crypto');
const { env } = require('../../config/env');
const { ServiceUnavailableError, BadRequestError } = require('../../utils/errors');
const { canonicalStringify, sha256Hex } = require('../../utils/crypto');

/**
 * Ephemeral Ed25519 keypair registry used ONLY when CREDENTIAL_INTEGRATION_MODE === 'development_mock'
 * and NODE_ENV !== 'production'. Never used in production.
 */
const devKeyStore = new Map();

function isMockModeAllowed() {
  return env.nodeEnv !== 'production' && env.credentialIntegrationMode === 'development_mock';
}

// RFC 8410 PKCS#8 DER prefix for a 32-byte raw Ed25519 private key seed.
const ED25519_PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

function getOrCreateDevKeyPair(did) {
  if (!isMockModeAllowed()) {
    throw new ServiceUnavailableError('Development mock keypair is disabled outside development_mock mode.');
  }
  const cacheKey = `${sha256Hex(env.sessionSecret).slice(0, 16)}:${did}`;
  if (!devKeyStore.has(cacheKey)) {
    // Deterministic dev-only seed from DID + runtime session secret so dev restarts preserve verifiability.
    const seed = crypto
      .createHash('sha256')
      .update(`${env.sessionSecret}:certverify-dev-ed25519:${did}`, 'utf8')
      .digest();
    const pkcs8Der = Buffer.concat([ED25519_PKCS8_PREFIX, seed]);
    const privateKey = crypto.createPrivateKey({ key: pkcs8Der, format: 'der', type: 'pkcs8' });
    const publicKey = crypto.createPublicKey(privateKey);
    devKeyStore.set(cacheKey, { privateKey, publicKey });
  }
  return devKeyStore.get(cacheKey);
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function callIdsApi(path, method = 'GET', body = null) {
  if (!env.idsApiBaseUrl) {
    throw new ServiceUnavailableError(
      'IDS_API_BASE_URL is not configured. Configure an active Hyperledger Indy / IDS agent endpoint.',
      'IDS_NOT_CONFIGURED'
    );
  }
  const url = `${env.idsApiBaseUrl.replace(/\/+$/, '')}${path}`;
  const headers = {
    'Content-Type': 'application/json',
  };
  if (env.idsApiKey) {
    headers['X-API-Key'] = env.idsApiKey;
    headers.Authorization = `Bearer ${env.idsApiKey}`;
  }

  let res;
  try {
    res = await fetchWithTimeout(
      url,
      {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      },
      6000
    );
  } catch (err) {
    throw new ServiceUnavailableError(
      `Unable to reach IDS API at ${env.idsApiBaseUrl}: ${err.message}`,
      'IDS_UNREACHABLE'
    );
  }

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    if (res.status >= 500 || res.status === 503) {
      throw new ServiceUnavailableError(json.message || 'IDS service returned an upstream error.', 'IDS_UPSTREAM_ERROR');
    }
    throw new BadRequestError(json.message || `IDS API rejected request (${res.status}).`, [], 'IDS_REQUEST_REJECTED');
  }

  return json;
}

class IdsBlockchainService {
  getCapabilities() {
    if (isMockModeAllowed()) {
      return {
        integrationMode: 'development_mock',
        simulated: true,
        networkName: 'BCovrin Test Network (Simulated Dev Adapter)',
        revocationSupported: true,
        supportsDidRegistration: true,
      };
    }

    return {
      integrationMode: 'real',
      simulated: false,
      networkName: env.bcovrinNetwork === 'testnet' ? 'BCovrin Test Network' : env.bcovrinNetwork,
      revocationSupported: Boolean(env.idsApiBaseUrl),
      supportsDidRegistration: Boolean(env.idsApiBaseUrl),
    };
  }

  async getNetworkStatus() {
    const checkedAt = new Date().toISOString();
    const caps = this.getCapabilities();

    if (isMockModeAllowed()) {
      return {
        networkName: 'BCovrin Test Network',
        integrationMode: 'development_mock',
        simulated: true,
        connected: false,
        infrastructureAvailable: true,
        statusLabel: 'Simulated (Development Only)',
        ledgerUrl: env.bcovrinLedgerUrl,
        idsConfigured: Boolean(env.idsApiBaseUrl),
        revocationSupported: true,
        lastCheckedAt: checkedAt,
        notice: 'Running with explicit development_mock adapter. Production mode requires live IDS SDK/API and BCovrin genesis configuration.',
      };
    }

    // Real mode: probe BCovrin genesis/status and IDS API health truthfully
    let bcovrinReachable = false;
    let bcovrinError = null;
    try {
      const res = await fetchWithTimeout(`${env.bcovrinLedgerUrl.replace(/\/+$/, '')}/genesis`, { method: 'GET' }, 3500);
      bcovrinReachable = res.ok;
      if (!res.ok) {
        bcovrinError = `BCovrin ledger returned HTTP ${res.status}`;
      }
    } catch (err) {
      bcovrinError = err.message;
    }

    let idsAvailable = false;
    let idsError = null;
    if (!env.idsApiBaseUrl || !env.idsIssuerDid) {
      idsError = 'IDS_API_BASE_URL or IDS_ISSUER_DID is not configured.';
    } else {
      try {
        await callIdsApi('/health', 'GET');
        idsAvailable = true;
      } catch (err) {
        idsError = err.message;
      }
    }

    return {
      networkName: caps.networkName,
      integrationMode: 'real',
      simulated: false,
      connected: bcovrinReachable && idsAvailable,
      bcovrinReachable,
      infrastructureAvailable: idsAvailable,
      statusLabel: bcovrinReachable && idsAvailable ? 'Connected' : 'Unavailable',
      ledgerUrl: env.bcovrinLedgerUrl,
      idsConfigured: Boolean(env.idsApiBaseUrl && env.idsIssuerDid),
      revocationSupported: idsAvailable,
      lastCheckedAt: checkedAt,
      diagnostics: {
        bcovrinError,
        idsError,
      },
    };
  }

  async resolveDid(did) {
    if (!did) {
      throw new BadRequestError('DID is required for resolution.');
    }

    if (isMockModeAllowed()) {
      const isValidFormat = did.startsWith('did:indy:') || did.startsWith('did:sov:') || did.startsWith('did:key:');
      return {
        did,
        resolved: isValidFormat,
        simulated: true,
        networkName: 'BCovrin Test Network (Simulated)',
        verkey: isValidFormat ? `sim_verkey_${sha256Hex(did).slice(0, 24)}` : null,
      };
    }

    const result = await callIdsApi(`/dids/${encodeURIComponent(did)}`, 'GET');
    return {
      did,
      resolved: Boolean(result && (result.did || result.verkey)),
      simulated: false,
      networkName: 'BCovrin Test Network',
      ...result,
    };
  }

  async createAuthProofRequest({ challenge, requestReference, intendedRole, expiresAt }) {
    if (isMockModeAllowed()) {
      return {
        requestReference,
        challenge,
        audience: env.frontendUrl,
        intendedRole,
        expiresAt,
        proofType: 'IndyAnonCredsAuthProofRequest',
        trustedIssuerDids: [env.idsIssuerDid || 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321'],
        requestedAttributes: ['did', 'role', 'email'],
        simulated: true,
      };
    }

    const result = await callIdsApi('/auth/proof-requests', 'POST', {
      challenge,
      requestReference,
      audience: env.frontendUrl,
      intendedRole,
      expiresAt,
      walletReference: env.idsWalletReference,
    });
    return {
      ...result,
      simulated: false,
    };
  }

  /**
   * Development-only helper to produce an authentic Ed25519 signature over a challenge
   * so the full passwordless verification flow can be exercised without a physical mobile wallet.
   */
  signDevAuthPresentation({ did, role, email, challenge, requestReference, audience }) {
    if (!isMockModeAllowed()) {
      throw new ServiceUnavailableError('Simulated wallet signing is not available in production.');
    }
    const { privateKey, publicKey } = getOrCreateDevKeyPair(did);
    const issuedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const issuerDid = env.idsIssuerDid || 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321';

    const presentationPayload = {
      type: 'VerifiablePresentation',
      holderDid: did,
      issuerDid,
      role,
      email,
      challenge,
      requestReference,
      audience: audience || env.frontendUrl,
      issuedAt,
      expiresAt,
    };

    const payloadBytes = Buffer.from(canonicalStringify(presentationPayload), 'utf8');
    const signature = crypto.sign(null, payloadBytes, privateKey).toString('base64');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });

    return {
      ...presentationPayload,
      proof: {
        type: 'Ed25519Signature2020',
        verificationMethod: `${did}#keys-1`,
        signatureValue: signature,
        publicKeyPem,
      },
      simulated: true,
    };
  }

  async verifyAuthPresentation({ presentation, expectedChallenge, expectedRequestReference, expectedRole }) {
    if (!presentation || typeof presentation !== 'object') {
      return { valid: false, reason: 'Missing credential presentation payload.' };
    }

    if (isMockModeAllowed()) {
      const {
        holderDid,
        issuerDid,
        role,
        challenge,
        requestReference,
        audience,
        expiresAt,
        proof,
      } = presentation;

      if (!holderDid || !proof?.signatureValue) {
        return { valid: false, reason: 'Credential presentation lacks holder DID or cryptographic proof.' };
      }
      if (challenge !== expectedChallenge || requestReference !== expectedRequestReference) {
        return { valid: false, reason: 'Presentation challenge or request reference mismatch.' };
      }
      if (audience && audience !== env.frontendUrl) {
        return { valid: false, reason: 'Presentation audience mismatch.' };
      }
      if (role && role !== expectedRole) {
        return { valid: false, reason: 'Credential role does not match selected login portal.' };
      }
      if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
        return { valid: false, reason: 'Identity credential presentation has expired.' };
      }

      const expectedIssuerDid = env.idsIssuerDid || 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321';
      if (issuerDid && issuerDid !== expectedIssuerDid) {
        return { valid: false, reason: 'Identity credential issuer DID is not trusted.' };
      }

      const unsignedPayload = {
        type: presentation.type || 'VerifiablePresentation',
        holderDid,
        issuerDid: issuerDid || expectedIssuerDid,
        role: presentation.role,
        email: presentation.email,
        challenge,
        requestReference,
        audience: audience || env.frontendUrl,
        issuedAt: presentation.issuedAt,
        expiresAt,
      };

      try {
        const keyPair = getOrCreateDevKeyPair(holderDid);
        const expectedPubPem = keyPair.publicKey.export({ type: 'spki', format: 'pem' });
        if (proof.publicKeyPem && proof.publicKeyPem !== expectedPubPem) {
          return { valid: false, reason: 'Presentation public key does not match enrolled DID key.' };
        }
        const verified = crypto.verify(
          null,
          Buffer.from(canonicalStringify(unsignedPayload), 'utf8'),
          keyPair.publicKey,
          Buffer.from(proof.signatureValue, 'base64')
        );
        if (!verified) {
          return { valid: false, reason: 'Cryptographic proof signature verification failed.' };
        }
      } catch {
        return { valid: false, reason: 'Malformed cryptographic proof signature.' };
      }

      return {
        valid: true,
        did: holderDid,
        issuerDid: issuerDid || expectedIssuerDid,
        simulated: true,
      };
    }

    const result = await callIdsApi('/auth/verify-presentation', 'POST', {
      presentation,
      expectedChallenge,
      expectedRequestReference,
      expectedAudience: env.frontendUrl,
      expectedRole,
    });

    return {
      valid: Boolean(result.verified),
      did: result.holderDid,
      issuerDid: result.issuerDid,
      reason: result.reason || null,
      simulated: false,
    };
  }

  async issueCredential({ credentialIdentifier, issuerDid, holderDid, schemaName, schemaVersion, claims, expiresAt }) {
    if (isMockModeAllowed()) {
      const effectiveIssuerDid = issuerDid || env.idsIssuerDid || 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321';
      const schemaReference = `${effectiveIssuerDid}:2:${schemaName || 'ProvisionalCertificate'}:${schemaVersion || '1.0'}`;
      const credentialDefinitionReference = `${effectiveIssuerDid}:3:CL:1024:ProvisionalCertDef`;
      const { privateKey, publicKey } = getOrCreateDevKeyPair(effectiveIssuerDid);

      const signedEnvelope = {
        credentialIdentifier,
        issuerDid: effectiveIssuerDid,
        holderDid,
        schemaReference,
        credentialDefinitionReference,
        claims,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      };

      const signature = crypto
        .sign(null, Buffer.from(canonicalStringify(signedEnvelope), 'utf8'), privateKey)
        .toString('base64');

      return {
        simulated: true,
        issuerDid: effectiveIssuerDid,
        schemaReference,
        credentialDefinitionReference,
        credentialReference: `sim-indy-cred:${credentialIdentifier}`,
        ledgerReference: `bcovrin:testnet:sim-tx:${sha256Hex(credentialIdentifier).slice(0, 16)}`,
        networkName: 'BCovrin Test Network (Simulated)',
        operationStatus: 'SIMULATED',
        digitalProof: {
          type: 'IndyAnonCredsSimulatedEd25519',
          signatureValue: signature,
          publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }),
        },
        delivered: true,
      };
    }

    const result = await callIdsApi('/credentials/issue', 'POST', {
      credentialIdentifier,
      issuerDid: issuerDid || env.idsIssuerDid,
      holderDid,
      walletReference: env.idsWalletReference,
      schemaName,
      schemaVersion,
      claims,
      expiresAt,
    });

    return {
      simulated: false,
      issuerDid: result.issuerDid || issuerDid || env.idsIssuerDid,
      schemaReference: result.schemaReference,
      credentialDefinitionReference: result.credentialDefinitionReference,
      credentialReference: result.credentialReference,
      ledgerReference: result.ledgerReference,
      networkName: env.bcovrinNetwork === 'testnet' ? 'BCovrin Test Network' : env.bcovrinNetwork,
      operationStatus: 'CONFIRMED',
      digitalProof: result.proof,
      delivered: Boolean(result.delivered),
    };
  }

  async verifyIssuedCredential({ credential, presentedProof = null }) {
    if (isMockModeAllowed()) {
      const claims = credential.credential_claims || {};
      const proof = presentedProof || claims._digitalProof;
      const effectiveIssuerDid = credential.issuer_did;

      if (!proof || !proof.signatureValue) {
        return {
          infrastructureAvailable: true,
          simulated: true,
          signatureValid: false,
          revocationChecked: false,
          revocationStatus: 'UNCHECKED',
          issuerTrusted: false,
          reason: 'Credential digital signature proof is missing.',
        };
      }

      const expectedIssuerDid = env.idsIssuerDid || 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321';
      const issuerTrusted = effectiveIssuerDid === expectedIssuerDid || effectiveIssuerDid.startsWith('did:indy:bcovrin:test:');

      const signedClaims = { ...claims };
      delete signedClaims._digitalProof;

      const signedEnvelope = {
        credentialIdentifier: credential.credential_identifier,
        issuerDid: credential.issuer_did,
        holderDid: credential.holder_did || claims.holderDid,
        schemaReference: credential.schema_reference,
        credentialDefinitionReference: credential.credential_definition_reference,
        claims: signedClaims,
        expiresAt: credential.expires_at ? new Date(credential.expires_at).toISOString() : null,
      };

      let signatureValid = false;
      try {
        const keyPair = getOrCreateDevKeyPair(effectiveIssuerDid);
        const expectedPubPem = keyPair.publicKey.export({ type: 'spki', format: 'pem' });
        if (!proof.publicKeyPem || proof.publicKeyPem === expectedPubPem) {
          signatureValid = crypto.verify(
            null,
            Buffer.from(canonicalStringify(signedEnvelope), 'utf8'),
            keyPair.publicKey,
            Buffer.from(proof.signatureValue, 'base64')
          );
        }
      } catch {
        signatureValid = false;
      }

      const isRevoked = credential.credential_status === 'REVOKED';

      return {
        infrastructureAvailable: true,
        simulated: true,
        signatureValid,
        issuerTrusted,
        revocationChecked: true,
        revocationStatus: isRevoked ? 'REVOKED' : 'ACTIVE',
        ledgerReference: `bcovrin:testnet:sim-verify:${sha256Hex(credential.credential_identifier).slice(0, 12)}`,
      };
    }

    const result = await callIdsApi('/credentials/verify', 'POST', {
      credentialIdentifier: credential.credential_identifier,
      credentialReference: credential.credential_reference,
      issuerDid: credential.issuer_did,
      schemaReference: credential.schema_reference,
      credentialDefinitionReference: credential.credential_definition_reference,
      presentedProof,
    });

    return {
      infrastructureAvailable: true,
      simulated: false,
      signatureValid: Boolean(result.signatureValid),
      issuerTrusted: Boolean(result.issuerTrusted),
      revocationChecked: Boolean(result.revocationSupported),
      revocationStatus: result.revocationSupported
        ? (result.revoked ? 'REVOKED' : 'ACTIVE')
        : 'UNSUPPORTED',
      ledgerReference: result.ledgerReference || credential.credential_reference,
    };
  }

  async revokeIssuedCredential(credential) {
    if (isMockModeAllowed()) {
      return {
        revoked: true,
        simulated: true,
        networkName: 'BCovrin Test Network (Simulated)',
        ledgerReference: `bcovrin:testnet:sim-revoke:${sha256Hex(credential.credential_identifier).slice(0, 16)}`,
        operationStatus: 'SIMULATED',
      };
    }

    const result = await callIdsApi('/credentials/revoke', 'POST', {
      credentialIdentifier: credential.credential_identifier,
      credentialReference: credential.credential_reference,
      issuerDid: credential.issuer_did,
      walletReference: env.idsWalletReference,
    });

    if (!result.revocationSupported) {
      throw new BadRequestError(
        'Credential revocation is not supported by the configured IDS credential definition.',
        [],
        'REVOCATION_UNSUPPORTED'
      );
    }

    return {
      revoked: true,
      simulated: false,
      networkName: env.bcovrinNetwork === 'testnet' ? 'BCovrin Test Network' : env.bcovrinNetwork,
      ledgerReference: result.ledgerReference,
      operationStatus: 'CONFIRMED',
    };
  }
}

module.exports = new IdsBlockchainService();
