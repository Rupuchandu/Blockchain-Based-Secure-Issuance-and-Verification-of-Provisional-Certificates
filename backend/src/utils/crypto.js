const crypto = require('crypto');

/**
 * Produces a deterministic canonical JSON representation by sorting object keys recursively.
 */
function canonicalize(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }
  if (typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = canonicalize(value[key]);
      }
    }
    return sorted;
  }
  return value;
}

function canonicalStringify(payload) {
  return JSON.stringify(canonicalize(payload));
}

function sha256Hex(input) {
  const normalized = typeof input === 'string' ? input : canonicalStringify(input);
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

function generateSecureToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString('base64url');
}

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function generateUniqueDid() {
  const bytes = crypto.randomBytes(16);
  let value = BigInt(`0x${bytes.toString('hex')}`);
  let encoded = '';
  while (value > 0n) {
    encoded = BASE58_ALPHABET[Number(value % 58n)] + encoded;
    value /= 58n;
  }
  while (encoded.length < 22) {
    encoded = BASE58_ALPHABET[bytes[encoded.length % bytes.length] % 58] + encoded;
  }
  return `did:indy:bcovrin:test:${encoded.slice(0, 22)}`;
}

/**
 * Extracts the exact canonical fields hashed for credential integrity verification.
 * Any modification to any of these fields will alter the SHA-256 hash.
 */
function buildCanonicalCredentialPayload(claims) {
  return {
    credentialIdentifier: String(claims.credentialIdentifier || ''),
    issuerDid: String(claims.issuerDid || ''),
    holderDid: String(claims.holderDid || ''),
    schemaReference: String(claims.schemaReference || ''),
    credentialDefinitionReference: String(claims.credentialDefinitionReference || ''),
    institutionName: String(claims.institutionName || ''),
    studentName: String(claims.studentName || ''),
    rollNumber: String(claims.rollNumber || ''),
    registrationNumber: String(claims.registrationNumber || ''),
    degree: String(claims.degree || ''),
    branch: String(claims.branch || ''),
    academicYear: String(claims.academicYear || ''),
    graduationYear: Number(claims.graduationYear || 0),
    cgpa: Number(claims.cgpa || 0).toFixed(2),
    issuedAt: claims.issuedAt ? new Date(claims.issuedAt).toISOString() : '',
    expiresAt: claims.expiresAt ? new Date(claims.expiresAt).toISOString() : '',
  };
}

function hashCredentialClaims(claims) {
  return sha256Hex(buildCanonicalCredentialPayload(claims));
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

<<<<<<< HEAD
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 1) {
    throw new Error('Password must be a non-empty string.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST }).toString('hex');
  return `scrypt:${SCRYPT_COST}:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 4) return false;
  const [, costStr, salt, expectedHex] = parts;
  const cost = Number(costStr);
  if (!Number.isInteger(cost) || cost <= 0 || !salt || !expectedHex) return false;
  try {
    const derivedHex = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: cost }).toString('hex');
    return timingSafeEqualHex(derivedHex, expectedHex);
  } catch {
    return false;
  }
=======
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  const derivedHex = crypto.scryptSync(password, salt, 64).toString('hex');
  return timingSafeEqualHex(derivedHex, expectedHex);
}

function generateUniqueDid(roleName = 'USER') {
  const prefix = String(roleName || 'USER')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3) || 'USR';
  const randomPart = crypto.randomBytes(16).toString('base64url');
  return `did:indy:bcovrin:test:${prefix}${randomPart}`;
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
}

module.exports = {
  canonicalize,
  canonicalStringify,
  sha256Hex,
  generateSecureToken,
  generateUniqueDid,
  buildCanonicalCredentialPayload,
  hashCredentialClaims,
  timingSafeEqualHex,
  hashPassword,
  verifyPassword,
};
