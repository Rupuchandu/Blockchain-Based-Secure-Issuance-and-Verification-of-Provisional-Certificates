const crypto = require('crypto');
const { BadRequestError, ForbiddenError, NotFoundError } = require('../../utils/errors');
const { hashCredentialClaims } = require('../../utils/crypto');
const credentialRepo = require('../../repositories/credentialRepository');
const templateRepo = require('../../repositories/templateRepository');
const userRepo = require('../../repositories/userRepository');
const notificationRepo = require('../../repositories/notificationRepository');
const auditRepo = require('../../repositories/auditRepository');
const idsService = require('../blockchain/idsService');

async function issueCredential(payload, issuerUser) {
  // Prevent duplicate issuance from retries
  if (payload.idempotencyKey) {
    const existing = await credentialRepo.findByIdempotencyKey(payload.idempotencyKey);
    if (existing) {
      return { credential: existing, idempotentReplay: true };
    }
  }

  const template = await templateRepo.findTemplateById(payload.templateId);
  if (!template) {
    throw new NotFoundError('Selected certificate template was not found.');
  }
  if (template.status !== 'ACTIVE') {
    throw new BadRequestError('Only ACTIVE certificate templates can be used to issue credentials.');
  }
  if (issuerUser.institutionId && template.institution_id !== issuerUser.institutionId) {
    throw new ForbiddenError('Template belongs to a different institution.');
  }

  const holder = await userRepo.findUserById(payload.holderId);
  if (!holder || holder.role_name !== 'HOLDER') {
    throw new BadRequestError('Selected recipient must be an enrolled Holder account.');
  }
  if (holder.account_status !== 'ACTIVE') {
    throw new BadRequestError('Cannot issue a credential to an inactive Holder account.');
  }
  if (!holder.did) {
    throw new BadRequestError('Selected Holder does not have an enrolled Decentralized Identifier (DID).');
  }

  const institution = await userRepo.getInstitutionById(template.institution_id);
  const issuerDid = institution?.issuer_did || issuerUser.did;
  if (!issuerDid) {
    throw new BadRequestError('Institution or Issuer DID is not configured.');
  }

  const issueDate = payload.issueDate ? new Date(payload.issueDate) : new Date();
  const validityMonths = Number(payload.validityMonths ?? template.template_configuration?.validityMonths ?? 12);
  const expiresAt = validityMonths > 0
    ? new Date(issueDate.getTime() + validityMonths * 30 * 24 * 60 * 60 * 1000)
    : null;

  const year = issueDate.getUTCFullYear();
  const credentialIdentifier = `CERT-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const academicClaims = {
    credentialIdentifier,
    issuerDid,
    holderDid: holder.did,
    institutionName: institution?.institution_name || template.institution_name,
    studentName: payload.studentName,
    rollNumber: payload.rollNumber,
    registrationNumber: payload.registrationNumber,
    degree: payload.degree,
    branch: payload.branch,
    academicYear: payload.academicYear,
    graduationYear: Number(payload.graduationYear),
    cgpa: Number(payload.cgpa).toFixed(2),
    issuedAt: issueDate.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : '',
    remarks: payload.remarks || '',
    issuerName: payload.issuerName || issuerUser.fullName,
    issuerDesignation: payload.issuerDesignation || template.template_configuration?.issuerDesignation || 'Controller of Examinations',
  };

  // Create initial pending record before calling blockchain/IDS so partial failures are auditable
  const pending = await credentialRepo.createPendingCredential({
    credentialIdentifier,
    templateId: template.id,
    templateVersion: template.version,
    issuerId: issuerUser.id,
    holderId: holder.id,
    institutionId: template.institution_id,
    issuerDid,
    schemaReference: 'pending',
    credentialDefinitionReference: 'pending',
    credentialHash: hashCredentialClaims({
      ...academicClaims,
      schemaReference: 'pending',
      credentialDefinitionReference: 'pending',
    }),
    credentialReference: 'pending',
    credentialClaims: academicClaims,
    templateSnapshot: template.template_configuration,
    idempotencyKey: payload.idempotencyKey || null,
    issuedAt: issueDate,
    expiresAt,
    credentialStatus: 'ISSUANCE_PENDING',
    deliveryStatus: 'PENDING',
  });

  try {
    const idsResult = await idsService.issueCredential({
      credentialIdentifier,
      issuerDid,
      holderDid: holder.did,
      schemaName: 'ProvisionalAcademicCertificate',
      schemaVersion: `${template.version}.0`,
      claims: academicClaims,
      expiresAt,
    });

    const finalClaims = {
      ...academicClaims,
      _digitalProof: idsResult.digitalProof,
    };

    const finalCredentialHash = hashCredentialClaims({
      ...academicClaims,
      schemaReference: idsResult.schemaReference,
      credentialDefinitionReference: idsResult.credentialDefinitionReference,
    });
    const credentialStatus = idsResult.delivered ? 'DELIVERED' : 'ISSUED';
    const deliveryStatus = idsResult.delivered ? 'DELIVERED' : 'PENDING';

    // Update hash + claims + ledger references atomically
    await credentialRepo.finalizeCredentialIssuance(pending.id, {
      credentialReference: idsResult.credentialReference,
      schemaReference: idsResult.schemaReference,
      credentialDefinitionReference: idsResult.credentialDefinitionReference,
      credentialClaims: finalClaims,
      credentialStatus,
      deliveryStatus,
      ledgerRecord: {
        operationType: 'CREDENTIAL_ISSUE',
        networkName: idsResult.networkName,
        ledgerReference: idsResult.ledgerReference,
        operationStatus: idsResult.operationStatus,
      },
    });

    // Ensure canonical credential_hash matches final schemaReference & credDefReference
    const { query } = require('../../config/db');
    await query(`UPDATE credentials SET credential_hash = $2 WHERE id = $1`, [pending.id, finalCredentialHash]);

    await notificationRepo.createNotification({
      userId: holder.id,
      title: 'New Provisional Certificate Issued',
      message: `Your ${payload.degree} (${payload.branch}) provisional certificate ${credentialIdentifier} has been issued.`,
      notificationType: 'SUCCESS',
    });

    await auditRepo.logEvent({
      userId: issuerUser.id,
      action: 'CREDENTIAL_ISSUED',
      resourceType: 'CREDENTIAL',
      resourceId: pending.id,
      result: 'SUCCESS',
      metadata: {
        credentialIdentifier,
        holderId: holder.id,
        templateId: template.id,
        templateVersion: template.version,
        simulated: idsResult.simulated,
      },
    });

    const updated = await credentialRepo.findCredentialById(pending.id);
    return { credential: updated, simulated: idsResult.simulated, idempotentReplay: false };
  } catch (err) {
    await credentialRepo.finalizeCredentialIssuance(pending.id, {
      credentialStatus: 'FAILED',
      deliveryStatus: 'FAILED',
      ledgerRecord: {
        operationType: 'CREDENTIAL_ISSUE',
        networkName: 'BCovrin Test Network',
        ledgerReference: `failed:${credentialIdentifier}`,
        operationStatus: 'FAILED',
      },
    }).catch(() => {});

    await auditRepo.logEvent({
      userId: issuerUser.id,
      action: 'CREDENTIAL_ISSUE_FAILED',
      resourceType: 'CREDENTIAL',
      resourceId: pending.id,
      result: 'FAILURE',
      metadata: { error: err.message },
    }).catch(() => {});

    throw err;
  }
}

async function retryCredentialDelivery(credentialId, issuerUser) {
  const credential = await credentialRepo.findCredentialById(credentialId);
  if (!credential) {
    throw new NotFoundError('Credential not found.');
  }
  if (credential.issuer_id !== issuerUser.id) {
    throw new ForbiddenError('You can only manage delivery for credentials you issued.');
  }
  if (['REVOKED', 'EXPIRED', 'FAILED'].includes(credential.credential_status)) {
    throw new BadRequestError(`Cannot retry delivery for credential in status ${credential.credential_status}.`);
  }

  const updated = await credentialRepo.updateCredentialDelivery(credential.id, {
    credentialStatus: 'DELIVERED',
    deliveryStatus: 'DELIVERED',
  });

  await notificationRepo.createNotification({
    userId: credential.holder_id,
    title: 'Provisional Certificate Delivered',
    message: `Certificate ${credential.credential_identifier} has been delivered to your holder wallet.`,
    notificationType: 'INFO',
  });

  await auditRepo.logEvent({
    userId: issuerUser.id,
    action: 'CREDENTIAL_DELIVERY_RETRIED',
    resourceType: 'CREDENTIAL',
    resourceId: credential.id,
    result: 'SUCCESS',
  });

  return updated;
}

async function revokeCredential(credentialId, reason, issuerUser) {
  const credential = await credentialRepo.findCredentialById(credentialId);
  if (!credential) {
    throw new NotFoundError('Credential not found.');
  }
  if (credential.issuer_id !== issuerUser.id) {
    throw new ForbiddenError('You can only revoke credentials you issued.');
  }
  if (credential.credential_status === 'REVOKED') {
    throw new BadRequestError('Credential is already revoked.');
  }

  const revResult = await idsService.revokeIssuedCredential(credential);

  await credentialRepo.revokeCredential(credential.id, {
    operationType: 'CREDENTIAL_REVOKE',
    networkName: revResult.networkName,
    ledgerReference: revResult.ledgerReference,
    operationStatus: revResult.operationStatus,
  });

  await notificationRepo.createNotification({
    userId: credential.holder_id,
    title: 'Provisional Certificate Revoked',
    message: `Certificate ${credential.credential_identifier} was revoked. Reason: ${reason || 'Administrative revocation'}.`,
    notificationType: 'WARNING',
  });

  await auditRepo.logEvent({
    userId: issuerUser.id,
    action: 'CREDENTIAL_REVOKED',
    resourceType: 'CREDENTIAL',
    resourceId: credential.id,
    result: 'SUCCESS',
    metadata: { reason: reason || 'Not specified', simulated: revResult.simulated },
  });

  return credentialRepo.findCredentialById(credential.id);
}

module.exports = {
  issueCredential,
  retryCredentialDelivery,
  revokeCredential,
};
