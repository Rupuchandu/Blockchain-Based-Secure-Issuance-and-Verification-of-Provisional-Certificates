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

<<<<<<< HEAD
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
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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

<<<<<<< HEAD
const optionalDidSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().min(8).max(255).optional().nullable()
);

const coercedString = (schema) =>
  z.preprocess(
    (value) => (typeof value === 'number' || typeof value === 'bigint' ? String(value) : value),
    schema
  );
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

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
<<<<<<< HEAD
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
=======
  studentProfile: studentProfileSchema.optional().nullable(),
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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
<<<<<<< HEAD
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_APPROVAL', 'REJECTED']),
=======
  accountStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING', 'REJECTED']),
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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
<<<<<<< HEAD
  institutionSubtitle: z.string().trim().max(255).optional().default(''),
  institutionAddress: z.string().trim().max(500).optional().default(''),
  institutionLogo: optionalImageDataUrlSchema,
  signatureImage: optionalImageDataUrlSchema,
  sealImage: optionalImageDataUrlSchema,
  templateBackground: z.string().trim().max(500).optional().default(''),
  layoutMode: z.enum(['standard', 'narayana_official']).optional().default('standard'),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
  principalLabel: z.string().trim().max(255).optional().default('PRINCIPAL'),
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  issuerName: z.string().trim().min(2).max(255),
  issuerDesignation: z.string().trim().min(2).max(255),
  signatureLabel: z.string().trim().max(255).optional().default('Authorized Signatory'),
  validityMonths: z.coerce.number().int().min(0).max(120).default(12),
  description: z.string().trim().min(10).max(2000),
<<<<<<< HEAD
  closingText: z.string().trim().max(2000).optional().default(''),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#164E63'),
=======
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#0D3B3D'),
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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
<<<<<<< HEAD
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
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  graduationYear: z.coerce.number().int().min(1950).max(2100),
  examMonth: z.string().trim().max(32).optional().default(''),
  examYear: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  classDivision: z.string().trim().max(64).optional().default('First Class'),
  mediumOfInstruction: z.string().trim().max(64).optional().default('English'),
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

<<<<<<< HEAD
const bulkIssueValidationSchema = z.object({
  templateId: z.string().uuid(),
  records: z.array(issueCredentialSchema.omit({ templateId: true })).min(1).max(100),
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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

<<<<<<< HEAD
const createWalletProofRequestSchema = z.object({
  credentialIdentifier: z.string().trim().min(4).max(128),
=======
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
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
});

module.exports = {
  challengeSchema,
<<<<<<< HEAD
  loginSchema,
  verifierRegisterSchema,
  biometricStatusSchema,
  biometricRegisterSchema,
  biometricVerifyLoginSchema,
=======
  adminLoginSchema,
  checkEmailChallengeSchema,
  biometricRegisterSchema,
  biometricLoginSchema,
  verifierLoginSchema,
  verifierRegisterSchema,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  verifyProofSchema,
  devWalletSignSchema,
  studentProfileSchema,
  createUserSchema,
<<<<<<< HEAD
  bulkUsersSchema,
=======
  bulkUserItemSchema,
  bulkCreateUsersSchema,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  updateUserSchema,
  updateUserRoleSchema,
  updateUserStatusSchema,
  updateInstitutionSchema,
  createTemplateSchema,
  updateTemplateSchema,
  previewTemplateSchema,
  issueCredentialSchema,
  bulkIssueValidationSchema,
  revokeCredentialSchema,
  createShareSchema,
  verifyQrSchema,
  verifyLinkSchema,
  verifyPresentationSchema,
  createWalletProofRequestSchema,
};
