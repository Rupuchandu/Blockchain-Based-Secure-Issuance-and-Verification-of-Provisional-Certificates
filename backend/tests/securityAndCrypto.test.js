const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  canonicalStringify,
  hashCredentialClaims,
  sha256Hex,
  generateSecureToken,
  generateUniqueDid,
  hashPassword,
  verifyPassword,
} = require('../src/utils/crypto');
const { ROLES, PERMISSIONS, hasPermission } = require('../src/config/permissions');
const { parsePagination } = require('../src/utils/pagination');
const { encodeCode128B } = require('../src/utils/barcode');
const { maskAadhaar } = require('../src/services/credentials/pdfService');

describe('Canonical SHA-256 Hashing & Integrity', () => {
  it('produces identical SHA-256 hash regardless of object key order', () => {
    const a = { b: 2, a: 1, nested: { z: 'x', y: 'w' } };
    const b = { nested: { y: 'w', z: 'x' }, a: 1, b: 2 };
    assert.equal(canonicalStringify(a), canonicalStringify(b));
    assert.equal(sha256Hex(a), sha256Hex(b));
  });

  it('detects tampering when any canonical academic claim field is modified', () => {
    const original = {
      credentialIdentifier: 'CERT-2026-AABBCCDD',
      issuerDid: 'did:indy:bcovrin:test:Issuer123',
      holderDid: 'did:indy:bcovrin:test:Holder456',
      schemaReference: 'schema:1.0',
      credentialDefinitionReference: 'creddef:1.0',
      institutionName: 'National Institute of Technology',
      studentName: 'Aarav Patel',
      rollNumber: '2022CS1042',
      registrationNumber: 'REG-2022-88410',
      degree: 'Bachelor of Technology',
      branch: 'Computer Science & Engineering',
      academicYear: '2022-2026',
      graduationYear: 2026,
      cgpa: 9.18,
      issuedAt: '2026-06-01T00:00:00.000Z',
      expiresAt: '2027-06-01T00:00:00.000Z',
    };

    const originalHash = hashCredentialClaims(original);
    const tamperedHash = hashCredentialClaims({ ...original, cgpa: 9.95 });

    assert.notEqual(originalHash, tamperedHash);
    assert.equal(originalHash.length, 64);
  });

  it('generates high-entropy opaque tokens', () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    assert.notEqual(t1, t2);
    assert.ok(t1.length >= 40);
  });

  it('generates unique Indy/BCovrin-format DIDs', () => {
    const d1 = generateUniqueDid();
    const d2 = generateUniqueDid();
    assert.match(d1, /^did:indy:bcovrin:test:[1-9A-HJ-NP-Za-km-z]{22}$/);
    assert.match(d2, /^did:indy:bcovrin:test:[1-9A-HJ-NP-Za-km-z]{22}$/);
    assert.notEqual(d1, d2);
  });

  it('hashes and verifies passwords with per-user scrypt salts', () => {
    const h1 = hashPassword('StrongPass!23');
    const h2 = hashPassword('StrongPass!23');
    assert.ok(h1.startsWith('scrypt:'));
    assert.notEqual(h1, h2);
    assert.equal(verifyPassword('StrongPass!23', h1), true);
    assert.equal(verifyPassword('WrongPass!23', h1), false);
    assert.equal(verifyPassword('StrongPass!23', null), false);
  });
});

describe('Server-Side RBAC Permission Matrix', () => {
  it('enforces Admin cannot issue credentials or manage templates', () => {
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.USERS_MANAGE), true);
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.LOGS_FAILURE_VIEW), true);
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.CREDENTIALS_ISSUE), false);
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.CREDENTIALS_REVOKE), true);
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.TEMPLATES_MANAGE), false);
    assert.equal(hasPermission(ROLES.ADMIN, PERMISSIONS.CREDENTIALS_VERIFY), false);
  });

  it('enforces Issuer can manage templates and issue credentials, but cannot manage users', () => {
    assert.equal(hasPermission(ROLES.ISSUER, PERMISSIONS.TEMPLATES_MANAGE), true);
    assert.equal(hasPermission(ROLES.ISSUER, PERMISSIONS.CREDENTIALS_ISSUE), true);
    assert.equal(hasPermission(ROLES.ISSUER, PERMISSIONS.USERS_MANAGE), false);
    assert.equal(hasPermission(ROLES.ISSUER, PERMISSIONS.LOGS_FAILURE_VIEW), false);
  });

  it('enforces Holder can share own credentials and cannot issue or verify', () => {
    assert.equal(hasPermission(ROLES.HOLDER, PERMISSIONS.CREDENTIALS_SHARE_OWN), true);
    assert.equal(hasPermission(ROLES.HOLDER, PERMISSIONS.CREDENTIALS_ISSUE), false);
    assert.equal(hasPermission(ROLES.HOLDER, PERMISSIONS.CREDENTIALS_VERIFY), false);
  });

  it('enforces Verifier can verify credentials and cannot issue or view system failure logs', () => {
    assert.equal(hasPermission(ROLES.VERIFIER, PERMISSIONS.CREDENTIALS_VERIFY), true);
    assert.equal(hasPermission(ROLES.VERIFIER, PERMISSIONS.CREDENTIALS_ISSUE), false);
    assert.equal(hasPermission(ROLES.VERIFIER, PERMISSIONS.LOGS_FAILURE_VIEW), false);
  });
});

describe('Pagination Utility Safety', () => {
  it('safely defaults invalid or negative page and limit values', () => {
    assert.deepEqual(parsePagination('abc', 'xyz', 15, 50), { page: 1, limit: 15 });
    assert.deepEqual(parsePagination(-3, -10, 10, 50), { page: 1, limit: 10 });
    assert.deepEqual(parsePagination('2', '100', 10, 50), { page: 2, limit: 50 });
    assert.deepEqual(parsePagination('3', '20', 10, 50), { page: 3, limit: 20 });
  });
});

describe('Provisional Certificate Barcode & Privacy Helpers', () => {
  it('encodes Code 128B barcodes deterministically with valid start/stop patterns', () => {
    const pattern = encodeCode128B('CERT-2026-AABBCCDD');
    assert.ok(pattern.startsWith('211214')); // Start Code B
    assert.ok(pattern.endsWith('2331112')); // Stop symbol
    assert.equal(pattern, encodeCode128B('CERT-2026-AABBCCDD'));
    assert.notEqual(pattern, encodeCode128B('CERT-2026-11223344'));
  });

  it('masks Aadhaar numbers strictly to last 4 digits', () => {
    assert.equal(maskAadhaar('1234 5678 9012'), 'XXXX-XXXX-9012');
    assert.equal(maskAadhaar('123456789012'), 'XXXX-XXXX-9012');
    assert.equal(maskAadhaar('XXXX-XXXX-9012'), 'XXXX-XXXX-9012');
    assert.equal(maskAadhaar(''), '');
  });
});
