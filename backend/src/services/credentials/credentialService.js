const crypto = require('crypto');
const { env } = require('../../config/env');
const { BadRequestError, ForbiddenError, NotFoundError } = require('../../utils/errors');
const { hashCredentialClaims } = require('../../utils/crypto');
const credentialRepo = require('../../repositories/credentialRepository');
const templateRepo = require('../../repositories/templateRepository');
const userRepo = require('../../repositories/userRepository');
const notificationRepo = require('../../repositories/notificationRepository');
const auditRepo = require('../../repositories/auditRepository');
const idsService = require('../blockchain/idsService');
const pdfService = require('./pdfService');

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
  if (Number.isNaN(issueDate.getTime())) {
    throw new BadRequestError('Invalid issueDate format.', [], 'INVALID_DATE');
  }
  const validityMonths = Number(payload.validityMonths ?? template.template_configuration?.validityMonths ?? 12);
  const expiresAt = validityMonths > 0
    ? new Date(issueDate.getTime() + validityMonths * 30 * 24 * 60 * 60 * 1000)
    : null;

  const year = issueDate.getUTCFullYear();
  const credentialIdentifier = `CERT-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // Allocate sequential collision-resistant institutional PC number from PostgreSQL sequence
  let pcNumber = null;
  try {
    pcNumber = await credentialRepo.nextPcNumber();
  } catch {
    pcNumber = null;
  }
  if (!pcNumber) {
    pcNumber = String(year).slice(-2) + crypto.randomInt(1000, 9999);
  }

  const barcodeValue = credentialIdentifier;
  const aadhaarMasked = payload.aadhaarMasked
    ? pdfService.maskAadhaar(payload.aadhaarMasked)
    : pdfService.maskAadhaar(payload.aadhaarNumber);

  // Merge institutional header/assets into historical immutable template snapshot
  const templateCfg = template.template_configuration || {};
  const templateSnapshot = {
    ...templateCfg,
    institutionName: templateCfg.institutionName || institution?.institution_name || '',
    autonomousStatus: templateCfg.autonomousStatus ?? institution?.autonomous_status ?? '(AUTONOMOUS)',
    accreditationInfo: templateCfg.accreditationInfo || institution?.accreditation_info || '',
    affiliatedUniversity: templateCfg.affiliatedUniversity || institution?.affiliated_university || '',
    institutionAddress: templateCfg.institutionAddress || institution?.address || '',
    pincode: templateCfg.pincode || institution?.pincode || '',
    institutionLogo: templateCfg.institutionLogo || institution?.logo_reference || '',
    institutionEmblem: templateCfg.institutionEmblem || institution?.emblem_reference || '',
    controllerSignature: templateCfg.controllerSignature || institution?.controller_signature_reference || '',
    principalSignature: templateCfg.principalSignature || institution?.principal_signature_reference || '',
    officialSealLeft: templateCfg.officialSealLeft || institution?.official_seal_left_reference || '',
    officialSealRight: templateCfg.officialSealRight || institution?.official_seal_right_reference || '',
  };

  const academicClaims = {
    credentialIdentifier,
    pcNumber,
    barcodeValue,
    issuerDid,
    holderDid: holder.did,
    institutionName: institution?.institution_name || template.institution_name,
    studentName: payload.studentName,
    fatherName: payload.fatherName || '',
    motherName: payload.motherName || '',
    gender: payload.gender || 'UNSPECIFIED',
    aadhaarMasked,
    photoReference: payload.photoReference || '',
    rollNumber: payload.rollNumber,
    registrationNumber: payload.registrationNumber,
    degree: payload.degree,
    branch: payload.branch,
    academicYear: payload.academicYear,
    graduationYear: Number(payload.graduationYear),
    examMonth: payload.examMonth || '',
    examYear: payload.examYear || Number(payload.graduationYear),
    classDivision: payload.classDivision || 'First Class',
    mediumOfInstruction: payload.mediumOfInstruction || 'English',
    cgpa: Number(payload.cgpa).toFixed(2),
    issuedAt: issueDate.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : '',
    remarks: payload.remarks || '',
    issuerName: payload.issuerName || issuerUser.fullName,
    issuerDesignation: payload.issuerDesignation || templateCfg.issuerDesignation || 'Controller of Examinations',
  };

  // Create initial pending record before calling blockchain/IDS so partial failures are auditable
  let pending;
  try {
    pending = await credentialRepo.createPendingCredential({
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
      templateSnapshot,
      idempotencyKey: payload.idempotencyKey || null,
      issuedAt: issueDate,
      expiresAt,
      credentialStatus: 'ISSUANCE_PENDING',
      deliveryStatus: 'PENDING',
      pcNumber,
      barcodeValue,
      examMonth: academicClaims.examMonth,
      examYear: academicClaims.examYear,
      classDivision: academicClaims.classDivision,
      mediumOfInstruction: academicClaims.mediumOfInstruction,
    });
  } catch (err) {
    if (err.code === '23505' && payload.idempotencyKey) {
      const existing = await credentialRepo.findByIdempotencyKey(payload.idempotencyKey);
      if (existing) {
        return { credential: existing, idempotentReplay: true };
      }
    }
    throw err;
  }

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

    // Generate official A4 provisional certificate PDF & compute its SHA-256 digest
    const verificationUrl = `${env.frontendUrl.replace(/\/+$/, '')}/verify/deep-link?id=${encodeURIComponent(credentialIdentifier)}`;
    let pdfMeta = { storageReference: null, pdfSha256Hash: null };
    try {
      const pdfBuffer = await pdfService.generateCertificatePdfBuffer(
        {
          ...pending,
          pc_number: pcNumber,
          barcode_value: barcodeValue,
          credential_hash: finalCredentialHash,
          schema_reference: idsResult.schemaReference,
          credential_definition_reference: idsResult.credentialDefinitionReference,
          credential_claims: finalClaims,
          template_snapshot: templateSnapshot,
          issued_at: issueDate,
          expires_at: expiresAt,
          medium_of_instruction: academicClaims.mediumOfInstruction,
        },
        verificationUrl
      );
      pdfMeta = pdfService.saveCertificatePdfFile(credentialIdentifier, pdfBuffer);
    } catch (pdfErr) {
      throw new Error(`PDF generation failed: ${pdfErr.message}`);
    }

    // Update hash, claims, refs, PDF metadata, status, and ledger record atomically in a single transaction
    await credentialRepo.finalizeCredentialIssuance(pending.id, {
      credentialReference: idsResult.credentialReference,
      schemaReference: idsResult.schemaReference,
      credentialDefinitionReference: idsResult.credentialDefinitionReference,
      credentialHash: finalCredentialHash,
      credentialClaims: finalClaims,
      credentialStatus,
      deliveryStatus,
      pdfStorageReference: pdfMeta.storageReference,
      pdfSha256Hash: pdfMeta.pdfSha256Hash,
      ledgerRecord: {
        operationType: 'CREDENTIAL_ISSUE',
        networkName: idsResult.networkName,
        ledgerReference: idsResult.ledgerReference,
        operationStatus: idsResult.operationStatus,
      },
    });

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

  const studentName = credential.credential_claims?.studentName || credential.holder_name || 'Student';
  const rollNumber = credential.credential_claims?.rollNumber || 'N/A';
  const adminIds = await userRepo.listActiveAdminIds();
  for (const adminId of adminIds) {
    await notificationRepo.createNotification({
      userId: adminId,
      title: 'Certificate Revoked',
      message: `Certificate ${credential.credential_identifier} has been revoked for student ${studentName} (Roll No: ${rollNumber}).`,
      notificationType: 'WARNING',
    });
  }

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
