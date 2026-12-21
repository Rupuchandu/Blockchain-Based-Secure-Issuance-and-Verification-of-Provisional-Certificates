const { sha256Hex, hashCredentialClaims } = require('../../utils/crypto');
const { ServiceUnavailableError } = require('../../utils/errors');
const credentialRepo = require('../../repositories/credentialRepository');
const shareRepo = require('../../repositories/shareRepository');
const verificationRepo = require('../../repositories/verificationRepository');
const auditRepo = require('../../repositories/auditRepository');
const idsService = require('../blockchain/idsService');

function buildSteps(stepsState) {
  return [
    { key: 'resolving_credential', label: 'Resolving credential', status: stepsState.resolving || 'pending' },
    { key: 'checking_issuer', label: 'Checking issuer identity', status: stepsState.issuer || 'pending' },
    { key: 'validating_proof', label: 'Validating cryptographic proof', status: stepsState.proof || 'pending' },
    { key: 'checking_integrity', label: 'Checking credential integrity', status: stepsState.integrity || 'pending' },
    { key: 'checking_expiration', label: 'Checking expiration', status: stepsState.expiration || 'pending' },
    { key: 'checking_revocation', label: 'Checking revocation status', status: stepsState.revocation || 'pending' },
  ];
}

async function recordAndBuildResponse({
  credential = null,
  verifierId,
  verificationMethod,
  verificationStatus,
  signatureStatus,
  integrityStatus,
  expirationStatus,
  revocationStatus,
  failureReason = null,
  failureCategory = null,
  diagnosticInfo = {},
  steps,
  simulated = false,
}) {
  const { verificationLog, failedLog } = await verificationRepo.recordVerificationAttempt({
    credentialId: credential?.id || null,
    verifierId,
    verificationMethod,
    verificationStatus,
    signatureStatus,
    integrityStatus,
    expirationStatus,
    revocationStatus,
    failureReason,
    failureCategory,
    diagnosticInfo,
  });

  await auditRepo.logEvent({
    userId: verifierId,
    action: verificationStatus === 'VALID' ? 'CREDENTIAL_VERIFIED_VALID' : 'CREDENTIAL_VERIFIED_FAILED',
    resourceType: 'VERIFICATION',
    resourceId: verificationLog.id,
    result: verificationStatus === 'VALID' ? 'SUCCESS' : 'FAILURE',
    metadata: {
      credentialIdentifier: credential?.credential_identifier || null,
      verificationStatus,
      failureCategory,
      simulated,
    },
  });

  const claims = credential?.credential_claims || {};
  return {
    verificationId: verificationLog.id,
    correlationId: failedLog?.correlation_id || null,
    verificationStatus,
    signatureStatus,
    integrityStatus,
    expirationStatus,
    revocationStatus,
    failureReason,
    failureCategory,
    verifiedAt: verificationLog.verified_at,
    simulated,
    steps,
    credential: credential
      ? {
          id: credential.id,
          credentialIdentifier: credential.credential_identifier,
          studentName: claims.studentName || credential.holder_name,
          rollNumber: claims.rollNumber,
          degree: claims.degree,
          branch: claims.branch,
          academicYear: claims.academicYear,
          graduationYear: claims.graduationYear,
          cgpa: claims.cgpa,
          institutionName: claims.institutionName || credential.institution_name,
          issuedAt: credential.issued_at,
          expiresAt: credential.expires_at,
          issuerDid: credential.issuer_did,
          schemaReference: credential.schema_reference,
          credentialDefinitionReference: credential.credential_definition_reference,
          credentialReference: credential.credential_reference,
          credentialStatus: credential.credential_status,
        }
      : null,
  };
}

async function runCryptographicVerification({ credential, verifierId, verificationMethod, presentedProof = null, claimsOverride = null }) {
  if (!credential) {
    return recordAndBuildResponse({
      credential: null,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_NOT_FOUND',
      signatureStatus: 'UNCHECKED',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: 'UNCHECKED',
      failureReason: 'Credential could not be located in the registry.',
      failureCategory: 'UNKNOWN_CREDENTIAL',
      steps: buildSteps({ resolving: 'failed' }),
    });
  }

  let idsResult;
  try {
    idsResult = await idsService.verifyIssuedCredential({ credential, presentedProof });
  } catch (err) {
    const isUnavailable = err instanceof ServiceUnavailableError;
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'VERIFICATION_UNAVAILABLE',
      signatureStatus: 'UNAVAILABLE',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: 'UNAVAILABLE',
      failureReason: isUnavailable ? err.message : 'Verification service encountered an infrastructure failure.',
      failureCategory: 'BLOCKCHAIN_SERVICE_UNAVAILABLE',
      diagnosticInfo: { code: err.code || 'SERVICE_UNAVAILABLE' },
      steps: buildSteps({ resolving: 'done', issuer: 'unavailable', proof: 'unavailable' }),
    });
  }

  // Record ledger verification event
  await credentialRepo.createBlockchainRecord({
    credentialId: credential.id,
    operationType: 'CREDENTIAL_VERIFY',
    networkName: idsResult.simulated ? 'BCovrin Test Network (Simulated)' : 'BCovrin Test Network',
    ledgerReference: idsResult.ledgerReference || credential.credential_reference,
    operationStatus: idsResult.simulated ? 'SIMULATED' : 'CONFIRMED',
  });

  if (!idsResult.issuerTrusted) {
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_UNTRUSTED_ISSUER',
      signatureStatus: 'INVALID',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: idsResult.revocationStatus,
      failureReason: 'Credential issuer DID is not recognized as a trusted institution.',
      failureCategory: 'UNTRUSTED_ISSUER',
      simulated: idsResult.simulated,
      steps: buildSteps({ resolving: 'done', issuer: 'failed' }),
    });
  }

  if (!idsResult.signatureValid) {
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_INVALID_PROOF',
      signatureStatus: 'INVALID',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: idsResult.revocationStatus,
      failureReason: idsResult.reason || 'Digital signature or cryptographic proof validation failed.',
      failureCategory: 'INVALID_DIGITAL_SIGNATURE',
      simulated: idsResult.simulated,
      steps: buildSteps({ resolving: 'done', issuer: 'done', proof: 'failed' }),
    });
  }

  // Canonical SHA-256 integrity validation
  const claimsToCheck = claimsOverride || credential.credential_claims || {};
  const computedHash = hashCredentialClaims({
    ...claimsToCheck,
    credentialIdentifier: credential.credential_identifier,
    issuerDid: credential.issuer_did,
    holderDid: claimsToCheck.holderDid || credential.holder_did,
    schemaReference: credential.schema_reference,
    credentialDefinitionReference: credential.credential_definition_reference,
    issuedAt: credential.issued_at,
    expiresAt: credential.expires_at,
  });

  if (computedHash !== credential.credential_hash) {
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_TAMPERED',
      signatureStatus: 'VALID',
      integrityStatus: 'INVALID',
      expirationStatus: 'UNCHECKED',
      revocationStatus: idsResult.revocationStatus,
      failureReason: 'Credential integrity check failed: canonical SHA-256 digest mismatch indicates tampering.',
      failureCategory: 'TAMPERED_CREDENTIAL',
      simulated: idsResult.simulated,
      steps: buildSteps({ resolving: 'done', issuer: 'done', proof: 'done', integrity: 'failed' }),
    });
  }

  // Expiration check
  const isExpired =
    credential.credential_status === 'EXPIRED' ||
    (credential.expires_at && new Date(credential.expires_at).getTime() <= Date.now());

  if (isExpired) {
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_EXPIRED',
      signatureStatus: 'VALID',
      integrityStatus: 'VALID',
      expirationStatus: 'EXPIRED',
      revocationStatus: idsResult.revocationStatus,
      failureReason: 'Credential validity period has expired.',
      failureCategory: 'EXPIRED_CREDENTIAL',
      simulated: idsResult.simulated,
      steps: buildSteps({
        resolving: 'done',
        issuer: 'done',
        proof: 'done',
        integrity: 'done',
        expiration: 'failed',
      }),
    });
  }

  // Revocation check
  const isRevoked =
    idsResult.revocationStatus === 'REVOKED' || credential.credential_status === 'REVOKED';

  if (isRevoked) {
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_REVOKED',
      signatureStatus: 'VALID',
      integrityStatus: 'VALID',
      expirationStatus: 'VALID',
      revocationStatus: 'REVOKED',
      failureReason: 'Credential has been revoked by the issuing institution.',
      failureCategory: 'REVOKED_CREDENTIAL',
      simulated: idsResult.simulated,
      steps: buildSteps({
        resolving: 'done',
        issuer: 'done',
        proof: 'done',
        integrity: 'done',
        expiration: 'done',
        revocation: 'failed',
      }),
    });
  }

  return recordAndBuildResponse({
    credential,
    verifierId,
    verificationMethod,
    verificationStatus: 'VALID',
    signatureStatus: 'VALID',
    integrityStatus: 'VALID',
    expirationStatus: 'VALID',
    revocationStatus: idsResult.revocationChecked ? 'ACTIVE' : 'UNSUPPORTED',
    simulated: idsResult.simulated,
    steps: buildSteps({
      resolving: 'done',
      issuer: 'done',
      proof: 'done',
      integrity: 'done',
      expiration: 'done',
      revocation: idsResult.revocationChecked ? 'done' : 'unsupported',
    }),
  });
}

async function verifyBySharingToken({ token, verifierId, verificationMethod }) {
  if (!token || typeof token !== 'string') {
    return recordAndBuildResponse({
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_NOT_FOUND',
      signatureStatus: 'UNCHECKED',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: 'UNCHECKED',
      failureReason: 'Missing or malformed verification token.',
      failureCategory: verificationMethod === 'QR_CODE' ? 'INVALID_QR_CODE' : 'EXPIRED_SHARING_LINK',
      steps: buildSteps({ resolving: 'failed' }),
    });
  }

  const share = await shareRepo.findShareByTokenHash(sha256Hex(token));
  if (!share) {
    return recordAndBuildResponse({
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_NOT_FOUND',
      signatureStatus: 'UNCHECKED',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'UNCHECKED',
      revocationStatus: 'UNCHECKED',
      failureReason: 'Sharing token does not match any authorized credential share.',
      failureCategory: verificationMethod === 'QR_CODE' ? 'INVALID_QR_CODE' : 'UNKNOWN_CREDENTIAL',
      steps: buildSteps({ resolving: 'failed' }),
    });
  }

  if (!share.is_active || new Date(share.expires_at).getTime() <= Date.now()) {
    const credential = await credentialRepo.findCredentialById(share.credential_id);
    return recordAndBuildResponse({
      credential,
      verifierId,
      verificationMethod,
      verificationStatus: 'INVALID_EXPIRED',
      signatureStatus: 'UNCHECKED',
      integrityStatus: 'UNCHECKED',
      expirationStatus: 'EXPIRED',
      revocationStatus: 'UNCHECKED',
      failureReason: share.is_active ? 'Certificate sharing link has expired.' : 'Certificate sharing link was revoked by the holder.',
      failureCategory: 'EXPIRED_SHARING_LINK',
      steps: buildSteps({ resolving: 'failed' }),
    });
  }

  const credential = await credentialRepo.findCredentialById(share.credential_id);
  return runCryptographicVerification({ credential, verifierId, verificationMethod });
}

async function verifyByQr({ qrPayload, verifierId }) {
  let token = null;
  let credentialIdentifier = null;

  if (typeof qrPayload === 'string') {
    const trimmed = qrPayload.trim();
    try {
      const parsed = JSON.parse(trimmed);
      token = parsed.shareToken || parsed.token || null;
      credentialIdentifier = parsed.credentialIdentifier || null;
      if (!token && parsed.verificationUrl) {
        const u = new URL(parsed.verificationUrl);
        token = u.searchParams.get('token');
      }
    } catch {
      if (trimmed.includes('token=')) {
        try {
          const u = new URL(trimmed);
          token = u.searchParams.get('token');
        } catch {
          const match = trimmed.match(/token=([^&\s]+)/);
          token = match ? match[1] : null;
        }
      } else if (trimmed.startsWith('CERT-')) {
        credentialIdentifier = trimmed;
      } else if (trimmed.length >= 20) {
        token = trimmed;
      }
    }
  } else if (qrPayload && typeof qrPayload === 'object') {
    token = qrPayload.shareToken || qrPayload.token || null;
    credentialIdentifier = qrPayload.credentialIdentifier || null;
  }

  if (token) {
    return verifyBySharingToken({ token, verifierId, verificationMethod: 'QR_CODE' });
  }

  if (credentialIdentifier) {
    const credential = await credentialRepo.findCredentialByIdentifier(credentialIdentifier);
    return runCryptographicVerification({ credential, verifierId, verificationMethod: 'QR_CODE' });
  }

  return recordAndBuildResponse({
    verifierId,
    verificationMethod: 'QR_CODE',
    verificationStatus: 'INVALID_NOT_FOUND',
    signatureStatus: 'UNCHECKED',
    integrityStatus: 'UNCHECKED',
    expirationStatus: 'UNCHECKED',
    revocationStatus: 'UNCHECKED',
    failureReason: 'QR code payload is invalid or does not reference a CertVerify credential.',
    failureCategory: 'INVALID_QR_CODE',
    steps: buildSteps({ resolving: 'failed' }),
  });
}

async function verifyByPresentation({ credentialIdentifier, presentedProof = null, claimsOverride = null, verifierId }) {
  const credential = await credentialRepo.findCredentialByIdentifier(credentialIdentifier);
  return runCryptographicVerification({
    credential,
    verifierId,
    verificationMethod: 'PRESENTATION',
    presentedProof,
    claimsOverride,
  });
}

module.exports = {
  verifyByQr,
  verifyBySharingToken,
  verifyByPresentation,
};
