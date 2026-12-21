const { z } = require('zod');

const roleEnum = z.enum(['ADMIN', 'ISSUER', 'HOLDER', 'VERIFIER']);

const challengeSchema = z.object({
  intendedRole: roleEnum,
});

const verifyProofSchema = z.object({
  challenge: z.string().min(16),
  requestReference: z.string().min(4),
  intendedRole: roleEnum,
  presentation: z.record(z.any()),
});

const devWalletSignSchema = z.object({
  email: z.string().email().optional(),
  did: z.string().min(8).optional(),
  intendedRole: roleEnum,
  challenge: z.string().min(16),
  requestReference: z.string().min(4),
}).refine((val) => Boolean(val.email || val.did), {
  message: 'Either email or did is required.',
});

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  did: z.string().trim().min(8).max(255).optional().nullable(),
  roleName: roleEnum,
  institutionId: z.string().uuid().optional().nullable(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  studentProfile: z.object({
    rollNumber: z.string().trim().min(2).max(64),
    registrationNumber: z.string().trim().min(2).max(64),
    degree: z.string().trim().min(2).max(128),
    branch: z.string().trim().min(2).max(128),
    academicYear: z.string().trim().min(4).max(32),
    graduationYear: z.coerce.number().int().min(1950).max(2100),
    cgpa: z.coerce.number().min(0).max(10),
  }).optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(255).optional(),
  email: z.string().trim().email().max(255).optional(),
  did: z.string().trim().min(8).max(255).optional().nullable(),
  institutionId: z.string().uuid().optional().nullable(),
});

const updateUserRoleSchema = z.object({
  roleName: roleEnum,
});

const updateUserStatusSchema = z.object({
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
});

const updateInstitutionSchema = z.object({
  institutionName: z.string().trim().min(2).max(255).optional(),
  address: z.string().trim().max(500).optional(),
  logoReference: z.string().trim().max(2000).optional(),
  issuerDid: z.string().trim().min(8).max(255).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const templateConfigSchema = z.object({
  certificateTitle: z.string().trim().min(2).max(200),
  institutionName: z.string().trim().min(2).max(255),
  institutionAddress: z.string().trim().max(500).optional().default(''),
  institutionLogo: z.string().trim().max(2000).optional().default(''),
  issuerName: z.string().trim().min(2).max(255),
  issuerDesignation: z.string().trim().min(2).max(255),
  signatureLabel: z.string().trim().max(255).optional().default('Authorized Signatory'),
  validityMonths: z.coerce.number().int().min(0).max(120).default(12),
  description: z.string().trim().min(10).max(2000),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#2563EB'),
  fields: z.array(z.string()).optional().default([
    'studentName', 'rollNumber', 'registrationNumber', 'degree', 'branch',
    'academicYear', 'graduationYear', 'cgpa', 'issuanceDate', 'validityPeriod',
  ]),
});

const createTemplateSchema = z.object({
  templateName: z.string().trim().min(2).max(255),
  description: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['ACTIVE', 'DRAFT']).optional().default('ACTIVE'),
  templateConfiguration: templateConfigSchema,
});

const updateTemplateSchema = z.object({
  templateName: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']).optional(),
  templateConfiguration: templateConfigSchema.optional(),
});

const issueCredentialSchema = z.object({
  templateId: z.string().uuid(),
  holderId: z.string().uuid(),
  studentName: z.string().trim().min(2).max(255),
  rollNumber: z.string().trim().min(2).max(64),
  registrationNumber: z.string().trim().min(2).max(64),
  degree: z.string().trim().min(2).max(128),
  branch: z.string().trim().min(2).max(128),
  academicYear: z.string().trim().min(4).max(32),
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  cgpa: z.coerce.number().min(0).max(10),
  issueDate: z.string().optional(),
  validityMonths: z.coerce.number().int().min(0).max(120).optional(),
  issuerName: z.string().trim().max(255).optional(),
  issuerDesignation: z.string().trim().max(255).optional(),
  remarks: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
});

const revokeCredentialSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

const createShareSchema = z.object({
  sharingMethod: z.enum(['QR_CODE', 'DEEP_LINK']),
  expiresInMinutes: z.coerce.number().int().min(5).max(43200).optional(),
});

const verifyQrSchema = z.object({
  qrPayload: z.union([z.string().min(1), z.record(z.any())]),
});

const verifyLinkSchema = z.object({
  token: z.string().min(8),
});

const verifyPresentationSchema = z.object({
  credentialIdentifier: z.string().min(4),
  presentedProof: z.record(z.any()).optional().nullable(),
  claimsOverride: z.record(z.any()).optional().nullable(),
});

module.exports = {
  challengeSchema,
  verifyProofSchema,
  devWalletSignSchema,
  createUserSchema,
  updateUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  updateInstitutionSchema,
  createTemplateSchema,
  updateTemplateSchema,
  issueCredentialSchema,
  revokeCredentialSchema,
  createShareSchema,
  verifyQrSchema,
  verifyLinkSchema,
  verifyPresentationSchema,
};
