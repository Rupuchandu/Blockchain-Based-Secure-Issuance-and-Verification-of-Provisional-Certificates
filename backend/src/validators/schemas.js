const { z } = require('zod');

const roleEnum = z.enum(['ADMIN', 'ISSUER', 'HOLDER', 'VERIFIER']);

const challengeSchema = z.object({
  intendedRole: roleEnum,
});

const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const checkEmailChallengeSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  intendedRole: z.enum(['ISSUER', 'HOLDER', 'VERIFIER']),
});

const verifierLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const verifierRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full Name is required.').max(255),
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits.'),
  organizationName: z.string().trim().min(2, 'Organization Name is required.').max(255),
  organizationType: z.string().trim().min(2, 'Organization Type is required.').max(128),
  designation: z.string().trim().min(2, 'Designation is required.').max(128),
  organizationAddress: z.string().trim().max(500).optional().default(''),
  organizationWebsite: z.string().trim().max(255).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  confirmPassword: z.string().min(1, 'Confirm Password is required.'),
}).refine((val) => val.password === val.confirmPassword, {
  message: 'Password and Confirm Password must match.',
  path: ['confirmPassword'],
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

const studentProfileSchema = z.object({
  rollNumber: z.string().trim().min(2).max(64),
  registrationNumber: z.string().trim().min(2).max(64),
  degree: z.string().trim().min(2).max(128),
  branch: z.string().trim().min(2).max(128),
  academicYear: z.string().trim().min(4).max(32),
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  cgpa: z.coerce.number().min(0).max(10),
  fatherName: z.string().trim().max(255).optional().default(''),
  motherName: z.string().trim().max(255).optional().default(''),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).optional().default('UNSPECIFIED'),
  aadhaarNumber: z
    .string()
    .trim()
    .refine((val) => val === '' || /^\d{12}$/.test(val), {
      message: 'Aadhaar number must be exactly 12 digits.',
    })
    .optional()
    .default(''),
  aadhaarMasked: z.string().trim().max(32).optional().default(''),
  photoReference: z.string().trim().max(2000000).optional().default(''),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
  examMonth: z.string().trim().max(32).optional().default(''),
  examYear: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  classDivision: z.string().trim().max(64).optional().default(''),
});

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  did: z.string().trim().min(8).max(255).optional().nullable(),
  roleName: roleEnum,
  institutionId: z.string().uuid().optional().nullable(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
  studentProfile: studentProfileSchema.optional().nullable(),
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
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING', 'REJECTED']),
});

const updateInstitutionSchema = z.object({
  institutionName: z.string().trim().min(2).max(255).optional(),
  address: z.string().trim().max(500).optional(),
  pincode: z.string().trim().max(24).optional(),
  autonomousStatus: z.string().trim().max(128).optional(),
  accreditationInfo: z.string().trim().max(500).optional(),
  affiliatedUniversity: z.string().trim().max(255).optional(),
  logoReference: z.string().trim().max(2000000).optional(),
  emblemReference: z.string().trim().max(2000000).optional(),
  controllerSignatureReference: z.string().trim().max(2000000).optional(),
  principalSignatureReference: z.string().trim().max(2000000).optional(),
  officialSealLeftReference: z.string().trim().max(2000000).optional(),
  officialSealRightReference: z.string().trim().max(2000000).optional(),
  issuerDid: z.string().trim().min(8).max(255).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const templateConfigSchema = z.object({
  certificateTitle: z.string().trim().min(2).max(200),
  institutionName: z.string().trim().min(2).max(255),
  autonomousStatus: z.string().trim().max(128).optional().default('(AUTONOMOUS)'),
  accreditationInfo: z.string().trim().max(500).optional().default(''),
  affiliatedUniversity: z.string().trim().max(255).optional().default(''),
  institutionAddress: z.string().trim().max(500).optional().default(''),
  pincode: z.string().trim().max(24).optional().default(''),
  institutionLogo: z.string().trim().max(2000000).optional().default(''),
  institutionEmblem: z.string().trim().max(2000000).optional().default(''),
  controllerSignature: z.string().trim().max(2000000).optional().default(''),
  principalSignature: z.string().trim().max(2000000).optional().default(''),
  officialSealLeft: z.string().trim().max(2000000).optional().default(''),
  officialSealRight: z.string().trim().max(2000000).optional().default(''),
  issuerName: z.string().trim().min(2).max(255),
  issuerDesignation: z.string().trim().min(2).max(255),
  signatureLabel: z.string().trim().max(255).optional().default('Authorized Signatory'),
  validityMonths: z.coerce.number().int().min(0).max(120).default(12),
  description: z.string().trim().min(10).max(2000),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#0D3B3D'),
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
  fatherName: z.string().trim().max(255).optional().default(''),
  motherName: z.string().trim().max(255).optional().default(''),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).optional().default('UNSPECIFIED'),
  aadhaarNumber: z
    .string()
    .trim()
    .refine((val) => val === '' || /^\d{12}$/.test(val), {
      message: 'Aadhaar number must be exactly 12 digits.',
    })
    .optional()
    .default(''),
  aadhaarMasked: z.string().trim().max(32).optional().default(''),
  photoReference: z.string().trim().max(2000000).optional().default(''),
  rollNumber: z.string().trim().min(2).max(64),
  registrationNumber: z.string().trim().min(2).max(64),
  degree: z.string().trim().min(2).max(128),
  branch: z.string().trim().min(2).max(128),
  academicYear: z.string().trim().min(4).max(32),
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  examMonth: z.string().trim().max(32).optional().default(''),
  examYear: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  classDivision: z.string().trim().max(64).optional().default('First Class'),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
  cgpa: z.coerce.number().min(0).max(10),
  issueDate: z.string().optional(),
  validityMonths: z.coerce.number().int().min(0).max(120).optional(),
  issuerName: z.string().trim().max(255).optional(),
  issuerDesignation: z.string().trim().max(255).optional(),
  remarks: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().max(128).optional(),
});

const previewTemplateSchema = z.object({
  studentName: z.string().trim().max(255).optional().default('Sample Student Name'),
  fatherName: z.string().trim().max(255).optional().default('Sample Father Name'),
  motherName: z.string().trim().max(255).optional().default('Sample Mother Name'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED']).optional().default('UNSPECIFIED'),
  aadhaarMasked: z.string().trim().max(32).optional().default(''),
  photoReference: z.string().trim().max(2000000).optional().default(''),
  rollNumber: z.string().trim().max(64).optional().default('SAMPLE-HT-0001'),
  registrationNumber: z.string().trim().max(64).optional().default('SAMPLE-REG-0001'),
  degree: z.string().trim().max(128).optional().default('B.TECH'),
  branch: z.string().trim().max(128).optional().default('Computer Science & Engineering'),
  academicYear: z.string().trim().max(32).optional().default('2022-2026'),
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional().default(2026),
  examMonth: z.string().trim().max(32).optional().default('July'),
  examYear: z.coerce.number().int().min(1950).max(2100).optional().default(2026),
  classDivision: z.string().trim().max(64).optional().default('First Class'),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
  cgpa: z.coerce.number().min(0).max(10).optional().default(8.5),
  issueDate: z.string().optional(),
  pcNumber: z.string().trim().max(64).optional().default('PREVIEW'),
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

const bulkUserItemSchema = z.object({
  fullName: z.string().trim().min(2, 'Full Name must be at least 2 characters.').max(255),
  email: z.string().trim().email('Valid email address is required.').max(255),
  did: z
    .string()
    .trim()
    .max(255)
    .refine((v) => v === '' || v.length >= 8, { message: 'DID must be at least 8 characters.' })
    .optional()
    .nullable(),
  roleName: z.enum(['ISSUER', 'HOLDER']),
  studentProfile: studentProfileSchema.optional().nullable(),
});

const bulkCreateUsersSchema = z.object({
  users: z
    .array(z.record(z.any()))
    .min(1, 'At least one user record is required.')
    .max(1000, 'Maximum 1000 users per bulk import.'),
});

const biometricRegisterSchema = z.object({
  token: z.string().min(16, 'Registration token is required.'),
  descriptor: z.array(z.number()).min(32).max(512),
});

const biometricLoginSchema = z.object({
  requestReference: z.string().min(4),
  challenge: z.string().min(16),
  descriptor: z.array(z.number()).min(32).max(512),
  sameDevice: z.boolean().optional().default(false),
});

module.exports = {
  challengeSchema,
  adminLoginSchema,
  checkEmailChallengeSchema,
  biometricRegisterSchema,
  biometricLoginSchema,
  verifierLoginSchema,
  verifierRegisterSchema,
  verifyProofSchema,
  devWalletSignSchema,
  studentProfileSchema,
  createUserSchema,
  bulkUserItemSchema,
  bulkCreateUsersSchema,
  updateUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  updateInstitutionSchema,
  createTemplateSchema,
  updateTemplateSchema,
  previewTemplateSchema,
  issueCredentialSchema,
  revokeCredentialSchema,
  createShareSchema,
  verifyQrSchema,
  verifyLinkSchema,
  verifyPresentationSchema,
};
