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
