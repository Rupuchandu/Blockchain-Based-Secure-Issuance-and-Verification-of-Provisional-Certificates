const { z } = require('zod');

const roleEnum = z.enum(['ADMIN', 'ISSUER', 'HOLDER', 'VERIFIER']);
const biometricRoleEnum = z.enum(['ISSUER', 'HOLDER']);
const faceDescriptorSchema = z.array(z.number().finite()).length(128, 'Face descriptor must contain 128 numeric values.');
const imageDataUrlSchema = z.string()
  .max(170000)
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/);
const optionalImageDataUrlSchema = z.union([z.literal(''), imageDataUrlSchema]).optional().default('');

const challengeSchema = z.object({
  intendedRole: roleEnum,
});

const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
  intendedRole: roleEnum.optional(),
});

const verifierRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(255),
  email: z.string().trim().email().max(255),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  organizationName: z.string().trim().min(2, 'Organization name is required.').max(255),
  registrationNotes: z.string().trim().max(500).optional().default(''),
});

const biometricStatusSchema = z.object({
  email: z.string().trim().email().max(255),
  intendedRole: biometricRoleEnum,
});

const biometricRegisterSchema = z.object({
  email: z.string().trim().email().max(255),
  intendedRole: biometricRoleEnum,
  faceDescriptor: faceDescriptorSchema,
});

const biometricVerifyLoginSchema = z.object({
  email: z.string().trim().email().max(255),
  intendedRole: biometricRoleEnum,
  faceDescriptor: faceDescriptorSchema,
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

const optionalDidSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(8).max(255).optional().nullable()
);

const coercedString = (schema) =>
  z.preprocess(
    (value) => (typeof value === 'number' || typeof value === 'bigint' ? String(value) : value),
    schema
  );

const createUserSchema = z.object({
  fullName: coercedString(z.string().trim().min(2).max(255)),
  email: z.string().trim().email().max(255),
  password: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : typeof value === 'number' || typeof value === 'bigint' ? String(value) : value),
    z.string().min(8, 'Password must be at least 8 characters.').max(128).optional()
  ),
  did: optionalDidSchema,
  roleName: roleEnum,
  institutionId: z.string().uuid().optional().nullable(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  studentProfile: z.object({
    rollNumber: coercedString(z.string().trim().min(1, 'Roll number is required.').max(64)),
    registrationNumber: coercedString(z.string().trim().min(1, 'Registration number is required.').max(64)),
    degree: coercedString(z.string().trim().min(2).max(128)),
    branch: coercedString(z.string().trim().min(2).max(128)),
    academicYear: coercedString(z.string().trim().min(2).max(32)),
    graduationYear: z.coerce.number().int().min(1950).max(2100),
    cgpa: z.coerce.number().min(0).max(10),
  }).optional().nullable(),
}).superRefine((val, ctx) => {
  if ((val.roleName === 'ADMIN' || val.roleName === 'VERIFIER') && !val.password) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['password'],
      message: 'Password must be at least 8 characters.',
    });
  }
});

const bulkUsersSchema = z.object({
  roleName: roleEnum,
  users: z.array(z.record(z.unknown())).min(1).max(500),
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(255).optional(),
  email: z.string().trim().email().max(255).optional(),
  did: optionalDidSchema,
  institutionId: z.string().uuid().optional().nullable(),
});

const updateUserRoleSchema = z.object({
  roleName: roleEnum,
});

const updateUserStatusSchema = z.object({
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_APPROVAL', 'REJECTED']),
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
  institutionSubtitle: z.string().trim().max(255).optional().default(''),
  institutionAddress: z.string().trim().max(500).optional().default(''),
  institutionLogo: optionalImageDataUrlSchema,
  signatureImage: optionalImageDataUrlSchema,
  sealImage: optionalImageDataUrlSchema,
  templateBackground: z.string().trim().max(500).optional().default(''),
  layoutMode: z.enum(['standard', 'narayana_official']).optional().default('standard'),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
  principalLabel: z.string().trim().max(255).optional().default('PRINCIPAL'),
  issuerName: z.string().trim().min(2).max(255),
  issuerDesignation: z.string().trim().min(2).max(255),
  signatureLabel: z.string().trim().max(255).optional().default('Authorized Signatory'),
  validityMonths: z.coerce.number().int().min(0).max(120).default(12),
  description: z.string().trim().min(10).max(2000),
  closingText: z.string().trim().max(2000).optional().default(''),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#164E63'),
  fields: z.array(z.string()).optional().default([
    'studentName', 'rollNumber', 'registrationNumber', 'degree', 'branch',
    'academicYear', 'graduationYear', 'cgpa', 'issueDate', 'validityPeriod',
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
  studentName: coercedString(z.string().trim().min(2).max(255)),
  fatherName: coercedString(z.string().trim().max(255)).optional(),
  motherName: coercedString(z.string().trim().max(255)).optional(),
  rollNumber: coercedString(z.string().trim().min(1, 'Roll number is required.').max(64)),
  hallTicketNumber: coercedString(z.string().trim().max(64)).optional(),
  aadhaarLastFour: z.union([z.literal(''), z.string().regex(/^\d{4}$/)]).optional(),
  registrationNumber: coercedString(z.string().trim().min(1, 'Registration number is required.').max(64)),
  degree: coercedString(z.string().trim().min(2).max(128)),
  branch: coercedString(z.string().trim().min(2).max(128)),
  academicYear: coercedString(z.string().trim().min(2).max(32)),
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  cgpa: z.coerce.number().min(0).max(10),
  examMonthYear: coercedString(z.string().trim().max(40)).optional(),
  classification: coercedString(z.string().trim().max(128)).optional(),
  issueDate: z.string().date().optional(),
  validityMonths: z.coerce.number().int().min(0).max(120).optional(),
  issuerName: coercedString(z.string().trim().max(255)).optional(),
  issuerDesignation: coercedString(z.string().trim().max(255)).optional(),
  remarks: coercedString(z.string().trim().max(500)).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
});

const bulkIssueValidationSchema = z.object({
  templateId: z.string().uuid(),
  records: z.array(issueCredentialSchema.omit({ templateId: true })).min(1).max(100),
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

const createWalletProofRequestSchema = z.object({
  credentialIdentifier: z.string().trim().min(4).max(128),
});

module.exports = {
  challengeSchema,
  loginSchema,
  verifierRegisterSchema,
  biometricStatusSchema,
  biometricRegisterSchema,
  biometricVerifyLoginSchema,
  verifyProofSchema,
  devWalletSignSchema,
  createUserSchema,
  bulkUsersSchema,
  updateUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  updateInstitutionSchema,
  createTemplateSchema,
  updateTemplateSchema,
  issueCredentialSchema,
  bulkIssueValidationSchema,
  revokeCredentialSchema,
  createShareSchema,
  verifyQrSchema,
  verifyLinkSchema,
  verifyPresentationSchema,
  createWalletProofRequestSchema,
};
