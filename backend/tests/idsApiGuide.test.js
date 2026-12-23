const { describe, it, before, afterEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/certverify_test';
process.env.SESSION_SECRET = 'test_session_secret_32_characters_long_key';
process.env.CREDENTIAL_INTEGRATION_MODE = 'real';
process.env.IDS_API_BASE_URL = 'https://ids.example.invalid';
process.env.IDS_API_KEY = 'test-bearer-token';
process.env.IDS_ISSUER_DID = 'did:example:issuer';
process.env.IDS_SCHEMA_ID = 'schema-id';
process.env.IDS_CREDENTIAL_DEFINITION_ID = 'cred-def-id';

const idsService = require('../src/services/blockchain/idsService');

let originalFetch;
let nextResponse;
let lastRequest;

function response(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify({ success: true, data }),
  };
}

describe('e-IDStack API Guide adapter', () => {
  before(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    lastRequest = null;
  });

  it('creates wallet credential offers with the documented Bearer header and body', async () => {
    nextResponse = {
      credentialExchange: { id: 'exchange-1' },
      schemaId: 'schema-id',
      credentialDefinitionId: 'cred-def-id',
      shortUrl: 'https://wallet.example.invalid/offer/1',
    };
    global.fetch = async (url, options) => {
      lastRequest = { url: String(url), options };
      return response(nextResponse);
    };

    const result = await idsService.issueCredential({
      credentialIdentifier: 'CERT-2026-ABCD1234',
      issuerDid: 'did:example:issuer',
      holderDid: 'did:example:holder',
      schemaName: 'ProvisionalAcademicCertificate',
      schemaVersion: '1.0',
      claims: { studentName: 'Aarav', graduationYear: 2026 },
      expiresAt: null,
    });

    assert.equal(lastRequest.url, 'https://ids.example.invalid/issuance/oob-offer');
    assert.equal(lastRequest.options.headers.Authorization, 'Bearer test-bearer-token');
    assert.equal(lastRequest.options.headers['X-API-Key'], undefined);
    const body = JSON.parse(lastRequest.options.body);
    assert.equal(body.credentialDefinitionId, 'cred-def-id');
    assert.equal(body.schemaId, 'schema-id');
    assert.equal(body.attributes.graduationYear, '2026');
    assert.equal(body.attributes.fatherName, '');
    assert.equal(body.category, 'education');
    assert.equal(Object.keys(body.attributes).length, idsService.PROVISIONAL_SCHEMA_ATTR_NAMES.length);
    assert.equal(result.credentialExchangeId, 'exchange-1');
    assert.equal(result.offerShortUrl, nextResponse.shortUrl);
    assert.ok(result.ledgerReference, 'ledgerReference must be populated for blockchain_records NOT NULL');
    assert.equal(result.delivered, false);
  });

  it('polls documented issuance and verification endpoints and unwraps data envelopes', async () => {
    const urls = [];
    global.fetch = async (url) => {
      urls.push(String(url));
      return response({ status: 'done', verified: true, issuerTrusted: true });
    };

    const offer = await idsService.getCredentialOfferStatus('exchange/a');
    const proof = await idsService.getVerificationProofStatus('proof/a');

    assert.deepEqual(urls, [
      'https://ids.example.invalid/issuance/offerStatus?credentialExchangeId=exchange%2Fa',
      'https://ids.example.invalid/verification/proofStatus?proofRecordId=proof%2Fa',
    ]);
    assert.equal(offer.status, 'done');
    assert.equal(proof.verified, true);
  });

  it('creates wallet proof requests using the guide credential-definition field', async () => {
    global.fetch = async (url, options) => {
      lastRequest = { url: String(url), options };
      return response({ proofRecordId: 'proof-1', shortUrl: 'https://wallet.example.invalid/proof/1' });
    };

    const result = await idsService.createVerificationProofRequest({
      credentialDefinitionId: 'cred-def-id',
      attributes: [{ name: 'studentName' }],
      comment: 'Verify certificate',
    });

    assert.equal(lastRequest.url, 'https://ids.example.invalid/verification/createproofRequest');
    assert.deepEqual(JSON.parse(lastRequest.options.body), {
      credDefId: 'cred-def-id',
      attributes: [{ name: 'studentName' }],
      comment: 'Verify certificate',
    });
    assert.equal(result.proofRecordId, 'proof-1');
  });

  it('sends schema and non-revocable credential-definition payloads', async () => {
    const calls = [];
    global.fetch = async (url, options) => {
      calls.push({ url: String(url), options });
      return response(
        calls.length === 1
          ? { schemaId: 'schema-created' }
          : { credentialDefinitionId: 'cred-def-created' }
      );
    };

    const schema = await idsService.createCredentialSchema({
      name: 'ProvisionalAcademicCertificate',
      version: '1.0',
      attributes: ['credentialIdentifier'],
    });
    const definition = await idsService.createCredentialDefinition({ schemaId: schema.schemaId });

    assert.equal(calls[0].url, 'https://ids.example.invalid/issuance/schema');
    assert.deepEqual(JSON.parse(calls[0].options.body), {
      name: 'ProvisionalAcademicCertificate',
      version: '1.0',
      attributes: [
        {
          attributeName: 'credentialIdentifier',
          schemaDataType: 'string',
          displayName: 'credentialIdentifier',
        },
      ],
    });
    assert.equal(calls[1].url, 'https://ids.example.invalid/issuance/credential-definition');
    assert.deepEqual(JSON.parse(calls[1].options.body), {
      schemaId: 'schema-created',
      tag: 'default',
      supportRevocation: false,
    });
    assert.equal(definition.credentialDefinitionId, 'cred-def-created');
  });

  it('accepts live e-IDStack proofStatus shape with cryptographicallyValid and trust.issuerTrusted', async () => {
    const db = require('../src/config/db');
    const { hashCredentialClaims } = require('../src/utils/crypto');
    const verificationService = require('../src/services/verification/verificationService');

    const claims = {
      credentialIdentifier: 'CERT-2027-TEST0001',
      issuerDid: 'did:example:issuer',
      holderDid: 'did:example:holder',
      institutionName: 'National Institute of Technology',
      studentName: 'deepak',
      rollNumber: '31',
      registrationNumber: '3',
      degree: 'B.Tech',
      branch: 'CSE-AIML',
      academicYear: '4 Year',
      graduationYear: 2027,
      cgpa: '9.30',
      issuedAt: '2026-12-23T00:00:00.000Z',
      expiresAt: '2027-12-23T00:00:00.000Z',
    };
    const credential = {
      id: 'cred-1',
      credential_identifier: claims.credentialIdentifier,
      issuer_did: claims.issuerDid,
      holder_did: claims.holderDid,
      holder_name: claims.studentName,
      institution_name: claims.institutionName,
      schema_reference: 'schema-id',
      credential_definition_reference: 'cred-def-id',
      credential_claims: claims,
      credential_hash: hashCredentialClaims({
        ...claims,
        schemaReference: 'schema-id',
        credentialDefinitionReference: 'cred-def-id',
      }),
      credential_status: 'DELIVERED',
      issued_at: claims.issuedAt,
      expires_at: claims.expiresAt,
    };
    const requestRow = {
      id: 'req-1',
      credential_id: 'cred-1',
      credential_identifier: claims.credentialIdentifier,
      verifier_id: 'verifier-1',
      proof_record_id: 'proof-live-1',
      expires_at: new Date(Date.now() + 60000).toISOString(),
      verification_log_id: null,
    };

    const mockQuery = async (text) => {
      const sql = text.replace(/\s+/g, ' ').trim();
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.includes('FROM ids_verification_requests r')) return { rows: [requestRow] };
      if (sql.includes('FROM credentials c')) return { rows: [credential] };
      if (sql.includes('INSERT INTO verification_logs')) return { rows: [{ id: 'vlog-1' }] };
      if (sql.includes('INSERT INTO audit_logs')) return { rows: [{ id: 'alog-1' }] };
      return { rows: [] };
    };
    db.setPool({
      query: mockQuery,
      connect: async () => ({ query: mockQuery, release: () => {} }),
      end: async () => {},
    });

    global.fetch = async () => response({
      state: 'done',
      cryptographicallyValid: true,
      trust: {
        issuerTrusted: true,
        assurance: 'TRUSTED_ISSUER',
      },
      assurance: 'TRUSTED_ISSUER',
      revealedAttributes: {
        credentialIdentifier: claims.credentialIdentifier,
        studentName: claims.studentName,
        rollNumber: claims.rollNumber,
        degree: claims.degree,
        institutionName: claims.institutionName,
      },
    });

    const outcome = await verificationService.pollIdsWalletProofRequest({
      requestId: 'req-1',
      verifierId: 'verifier-1',
    });

    assert.equal(outcome.status, 'VALID');
    assert.equal(outcome.verificationStatus, 'VALID');
    assert.equal(outcome.verified, true);
    assert.equal(outcome.issuerTrusted, true);
    assert.equal(outcome.integrityStatus, 'VALID');
    assert.equal(outcome.credential.studentName, 'deepak');
  });
});
