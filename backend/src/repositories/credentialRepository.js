const { query, withTransaction } = require('../config/db');

async function findCredentialById(id) {
  const res = await query(
    `SELECT c.*,
            u_issuer.full_name AS issuer_name, u_issuer.email AS issuer_email,
            u_holder.full_name AS holder_name, u_holder.email AS holder_email, u_holder.did AS holder_did,
            i.institution_name, i.institution_code, i.address AS institution_address, i.pincode,
            i.autonomous_status, i.accreditation_info, i.affiliated_university,
            i.logo_reference, i.emblem_reference, i.controller_signature_reference,
            i.principal_signature_reference, i.official_seal_left_reference, i.official_seal_right_reference,
            ct.template_name
     FROM credentials c
     JOIN users u_issuer ON u_issuer.id = c.issuer_id
     JOIN users u_holder ON u_holder.id = c.holder_id
     JOIN institutions i ON i.id = c.institution_id
     JOIN certificate_templates ct ON ct.id = c.template_id
     WHERE c.id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

async function findCredentialByIdentifier(credentialIdentifier) {
  const res = await query(
    `SELECT c.*,
            u_issuer.full_name AS issuer_name,
            u_holder.full_name AS holder_name, u_holder.did AS holder_did,
            i.institution_name, i.institution_code, i.address AS institution_address,
            ct.template_name
     FROM credentials c
     JOIN users u_issuer ON u_issuer.id = c.issuer_id
     JOIN users u_holder ON u_holder.id = c.holder_id
     JOIN institutions i ON i.id = c.institution_id
     JOIN certificate_templates ct ON ct.id = c.template_id
     WHERE c.credential_identifier = $1`,
    [credentialIdentifier]
  );
  return res.rows[0] || null;
}

async function findByIdempotencyKey(idempotencyKey) {
  if (!idempotencyKey) return null;
  const res = await query(`SELECT id FROM credentials WHERE idempotency_key = $1`, [idempotencyKey]);
  if (res.rows.length === 0) return null;
  return findCredentialById(res.rows[0].id);
}

const CREDENTIAL_SORT_COLUMNS = Object.freeze({
  created_at: 'c.created_at',
  issued_at: 'c.issued_at',
  expires_at: 'c.expires_at',
  credential_identifier: 'c.credential_identifier',
  credential_status: 'c.credential_status',
  delivery_status: 'c.delivery_status',
});

async function listCredentials({
  issuerId = null,
  holderId = null,
  institutionId = null,
  status = '',
  excludeRevoked = false,
  deliveryStatus = '',
  search = '',
  page = 1,
  limit = 10,
  sortBy = 'created_at',
  sortDir = 'desc',
}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (issuerId) {
    conditions.push(`c.issuer_id = $${idx}`);
    params.push(issuerId);
    idx += 1;
  }
  if (holderId) {
    conditions.push(`c.holder_id = $${idx}`);
    params.push(holderId);
    idx += 1;
  }
  if (institutionId) {
    conditions.push(`c.institution_id = $${idx}`);
    params.push(institutionId);
    idx += 1;
  }
  if (status) {
    conditions.push(`c.credential_status = $${idx}`);
    params.push(status);
    idx += 1;
  }
  if (excludeRevoked) {
    conditions.push(`c.credential_status != 'REVOKED'`);
  }
  if (deliveryStatus) {
    conditions.push(`c.delivery_status = $${idx}`);
    params.push(deliveryStatus);
    idx += 1;
  }
  if (search) {
    conditions.push(
      `(c.credential_identifier ILIKE $${idx} OR u_holder.full_name ILIKE $${idx} OR COALESCE(c.credential_claims->>'rollNumber','') ILIKE $${idx} OR COALESCE(c.credential_claims->>'degree','') ILIKE $${idx})`
    );
    params.push(`%${search}%`);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM credentials c
     JOIN users u_holder ON u_holder.id = c.holder_id
     ${whereClause}`,
    params
  );

  const sortColumn = CREDENTIAL_SORT_COLUMNS[sortBy] || CREDENTIAL_SORT_COLUMNS.created_at;
  const sortDirection = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const rowsRes = await query(
    `SELECT c.*,
            u_issuer.full_name AS issuer_name,
            u_holder.full_name AS holder_name, u_holder.email AS holder_email, u_holder.did AS holder_did,
            i.institution_name,
            ct.template_name
     FROM credentials c
     JOIN users u_issuer ON u_issuer.id = c.issuer_id
     JOIN users u_holder ON u_holder.id = c.holder_id
     JOIN institutions i ON i.id = c.institution_id
     JOIN certificate_templates ct ON ct.id = c.template_id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortDirection}
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    items: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    page,
    limit,
  };
}

async function nextPcNumber() {
  const res = await query(`SELECT nextval('pc_number_seq')::text AS pc_number`);
  return res.rows[0]?.pc_number || null;
}

async function createPendingCredential(data) {
  const res = await query(
    `INSERT INTO credentials (
      credential_identifier, template_id, template_version, issuer_id, holder_id, institution_id,
      issuer_did, schema_reference, credential_definition_reference, credential_hash,
      credential_reference, credential_claims, template_snapshot, idempotency_key,
      issued_at, expires_at, credential_status, delivery_status,
      pc_number, barcode_value, exam_month, exam_year, class_division, medium_of_instruction
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10,
      $11, $12, $13, $14,
      $15, $16, $17, $18,
      $19, $20, $21, $22, $23, $24
    )
    RETURNING id`,
    [
      data.credentialIdentifier,
      data.templateId,
      data.templateVersion,
      data.issuerId,
      data.holderId,
      data.institutionId,
      data.issuerDid,
      data.schemaReference,
      data.credentialDefinitionReference,
      data.credentialHash,
      data.credentialReference,
      JSON.stringify(data.credentialClaims),
      JSON.stringify(data.templateSnapshot),
      data.idempotencyKey || null,
      data.issuedAt,
      data.expiresAt,
      data.credentialStatus || 'ISSUANCE_PENDING',
      data.deliveryStatus || 'PENDING',
      data.pcNumber || null,
      data.barcodeValue || data.credentialIdentifier,
      data.examMonth || null,
      data.examYear ?? null,
      data.classDivision || null,
      data.mediumOfInstruction || null,
    ]
  );
  return findCredentialById(res.rows[0].id);
}

async function finalizeCredentialIssuance(id, {
  credentialReference,
  schemaReference,
  credentialDefinitionReference,
  credentialHash,
  credentialClaims,
  credentialStatus,
  deliveryStatus,
  pdfStorageReference,
  pdfSha256Hash,
  ledgerRecord,
}) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE credentials
       SET credential_reference = COALESCE($2, credential_reference),
           schema_reference = COALESCE($3, schema_reference),
           credential_definition_reference = COALESCE($4, credential_definition_reference),
           credential_hash = COALESCE($5, credential_hash),
           credential_claims = COALESCE($6, credential_claims),
           credential_status = $7,
           delivery_status = $8,
           pdf_storage_reference = COALESCE($9, pdf_storage_reference),
           pdf_sha256_hash = COALESCE($10, pdf_sha256_hash),
           updated_at = NOW()
       WHERE id = $1`,
      [
        id,
        credentialReference || null,
        schemaReference || null,
        credentialDefinitionReference || null,
        credentialHash || null,
        credentialClaims ? JSON.stringify(credentialClaims) : null,
        credentialStatus,
        deliveryStatus,
        pdfStorageReference || null,
        pdfSha256Hash || null,
      ]
    );

    if (ledgerRecord) {
      await client.query(
        `INSERT INTO blockchain_records (credential_id, operation_type, network_name, ledger_reference, operation_status)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          id,
          ledgerRecord.operationType,
          ledgerRecord.networkName,
          ledgerRecord.ledgerReference,
          ledgerRecord.operationStatus,
        ]
      );
    }
  });
}

async function updateCredentialDelivery(id, { credentialStatus, deliveryStatus }) {
  const res = await query(
    `UPDATE credentials
     SET credential_status = COALESCE($2, credential_status),
         delivery_status = $3,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [id, credentialStatus || null, deliveryStatus]
  );
  if (res.rows.length === 0) return null;
  return findCredentialById(id);
}

async function revokeCredential(id, ledgerRecord) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE credentials
       SET credential_status = 'REVOKED',
           updated_at = NOW()
       WHERE id = $1`,
      [id]
    );

    if (ledgerRecord) {
      await client.query(
        `INSERT INTO blockchain_records (credential_id, operation_type, network_name, ledger_reference, operation_status)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          id,
          ledgerRecord.operationType,
          ledgerRecord.networkName,
          ledgerRecord.ledgerReference,
          ledgerRecord.operationStatus,
        ]
      );
    }
  });
}

async function createBlockchainRecord({ credentialId = null, operationType, networkName, ledgerReference, operationStatus }) {
  const res = await query(
    `INSERT INTO blockchain_records (credential_id, operation_type, network_name, ledger_reference, operation_status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [credentialId, operationType, networkName, ledgerReference, operationStatus]
  );
  return res.rows[0];
}

async function listBlockchainRecords({ operationType = '', operationStatus = '', page = 1, limit = 20 }) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (operationType) {
    conditions.push(`br.operation_type = $${idx}`);
    params.push(operationType);
    idx += 1;
  }
  if (operationStatus) {
    conditions.push(`br.operation_status = $${idx}`);
    params.push(operationStatus);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM blockchain_records br ${whereClause}`, params);
  const rowsRes = await query(
    `SELECT br.*, c.credential_identifier
     FROM blockchain_records br
     LEFT JOIN credentials c ON c.id = br.credential_id
     ${whereClause}
     ORDER BY br.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    items: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    page,
    limit,
  };
}

async function findBlockchainRecordById(id) {
  const res = await query(
    `SELECT br.*, c.credential_identifier
     FROM blockchain_records br
     LEFT JOIN credentials c ON c.id = br.credential_id
     WHERE br.id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

async function getLatestBlockchainRecord() {
  const res = await query(
    `SELECT * FROM blockchain_records ORDER BY created_at DESC LIMIT 1`
  );
  return res.rows[0] || null;
}

module.exports = {
  findCredentialById,
  findCredentialByIdentifier,
  findByIdempotencyKey,
  nextPcNumber,
  listCredentials,
  createPendingCredential,
  finalizeCredentialIssuance,
  updateCredentialDelivery,
  revokeCredential,
  createBlockchainRecord,
  listBlockchainRecords,
  findBlockchainRecordById,
  getLatestBlockchainRecord,
};
