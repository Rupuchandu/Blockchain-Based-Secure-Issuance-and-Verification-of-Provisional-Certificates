const { env } = require('../../config/env');
const { generateSecureToken, sha256Hex } = require('../../utils/crypto');
const { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } = require('../../utils/errors');
const biometricRepo = require('../../repositories/biometricRepository');
const emailService = require('../email/emailService');

function validateDescriptor(descriptor) {
  if (!Array.isArray(descriptor) || descriptor.length < 32 || descriptor.length > 512) {
    throw new BadRequestError('Invalid facial biometric descriptor vector.');
  }
  const nums = descriptor.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) {
    throw new BadRequestError('Biometric descriptor contains non-numeric values.');
  }
  // L2 normalize for consistent cosine similarity
  const norm = Math.sqrt(nums.reduce((acc, v) => acc + v * v, 0));
  if (norm < 1e-6) {
    throw new BadRequestError('Captured face frame was blank or had insufficient detail. Please retry in good lighting.');
  }
  return nums.map((v) => Number((v / norm).toFixed(6)));
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

async function issueEnrollmentEmailForUser(user) {
  if (!user || !['ISSUER', 'HOLDER'].includes(user.role_name)) {
    return null;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + env.biometricTokenExpiryHours * 60 * 60 * 1000);

  await biometricRepo.createEnrollmentToken({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  const registrationUrl = `${env.frontendUrl.replace(/\/+$/, '')}/biometric-register?token=${encodeURIComponent(rawToken)}`;

  try {
    return await emailService.sendBiometricRegistrationEmail({
      to: user.email,
      fullName: user.full_name,
      roleName: user.role_name,
      registrationUrl,
    });
  } catch (err) {
    console.error(`Failed to send biometric registration email to ${user.email}:`, err.message);
    return { sent: false, mode: 'error', error: err.message, registrationUrl };
  }
}

async function getEnrollmentTokenDetails(rawToken) {
  const tokenHash = sha256Hex(rawToken);
  const record = await biometricRepo.findEnrollmentToken(tokenHash);
  if (!record) {
    throw new NotFoundError('Biometric registration token is invalid.');
  }
  if (record.used_at) {
    throw new BadRequestError('This biometric registration QR code has already been used.');
  }
  if (new Date(record.expires_at) <= new Date()) {
    throw new BadRequestError('This biometric registration QR code has expired.');
  }
  if (record.account_status !== 'ACTIVE') {
    throw new ForbiddenError('This user account is not active.');
  }

  return {
    fullName: record.full_name,
    email: record.email,
    roleName: record.role_name,
    expiresAt: record.expires_at,
  };
}

async function registerFaceBiometrics({ token, descriptor }) {
  const tokenHash = sha256Hex(token);
  const record = await biometricRepo.findEnrollmentToken(tokenHash);
  if (!record) {
    throw new NotFoundError('Biometric registration token is invalid.');
  }
  if (record.used_at) {
    throw new BadRequestError('This biometric registration QR code has already been used.');
  }
  if (new Date(record.expires_at) <= new Date()) {
    throw new BadRequestError('This biometric registration QR code has expired.');
  }

  const normalized = validateDescriptor(descriptor);
  const descriptorHash = sha256Hex(JSON.stringify(normalized));

  const saved = await biometricRepo.upsertUserBiometrics({
    userId: record.user_id,
    descriptor: normalized,
    descriptorHash,
  });
  await biometricRepo.markEnrollmentTokenUsed(record.id);

  return {
    enrolled: true,
    userId: record.user_id,
    email: record.email,
    roleName: record.role_name,
    enrolledAt: saved.enrolled_at,
  };
}

async function verifyFaceForLoginSession({ requestReference, challenge, descriptor }) {
  const session = await biometricRepo.findBiometricLoginSession(requestReference);
  if (!session) {
    throw new NotFoundError('Biometric login session not found.');
  }
  if (session.consumed_at) {
    throw new BadRequestError('This login QR session has already been used.');
  }
  if (new Date(session.expires_at) <= new Date()) {
    await biometricRepo.updateBiometricLoginStatus({ requestReference, status: 'EXPIRED' });
    throw new UnauthorizedError('Login QR code has expired. Please generate a new one.');
  }
  if (sha256Hex(challenge) !== session.challenge_hash) {
    throw new UnauthorizedError('Invalid login challenge.');
  }
  if (session.account_status !== 'ACTIVE') {
    throw new ForbiddenError('Account is not active.');
  }

  const enrolled = await biometricRepo.findUserBiometrics(session.user_id);
  if (!enrolled) {
    throw new BadRequestError(
      'Face biometrics are not registered for this account. Please scan the registration QR code sent to your email first.'
    );
  }

  const liveVector = validateDescriptor(descriptor);
  const storedVector = Array.isArray(enrolled.descriptor)
    ? enrolled.descriptor
    : JSON.parse(enrolled.descriptor);

  const similarity = cosineSimilarity(liveVector, storedVector);
  const matched = similarity >= env.biometricMatchThreshold;

  await biometricRepo.updateBiometricLoginStatus({
    requestReference,
    status: matched ? 'VERIFIED' : 'FAILED',
    similarityScore: Number(similarity.toFixed(4)),
  });

  if (!matched) {
    throw new UnauthorizedError(
      `Face biometrics did not match (similarity ${(similarity * 100).toFixed(1)}%). Please try again in good lighting.`,
      'BIOMETRIC_MISMATCH'
    );
  }

  return {
    verified: true,
    similarityScore: Number(similarity.toFixed(4)),
    userId: session.user_id,
    email: session.email,
    roleName: session.role_name,
  };
}

async function issueEnrollmentEmailsForBulkUsers(users) {
  const eligible = (users || []).filter((u) => ['ISSUER', 'HOLDER'].includes(u.role_name));
  if (eligible.length === 0) return { queued: 0, mode: 'none' };

  const expiresAt = new Date(Date.now() + env.biometricTokenExpiryHours * 60 * 60 * 1000);
  const baseUrl = env.frontendUrl.replace(/\/+$/, '');

  const prepared = eligible.map((u) => {
    const rawToken = generateSecureToken(32);
    return {
      user: u,
      tokenHash: sha256Hex(rawToken),
      expiresAt,
      registrationUrl: `${baseUrl}/biometric-register?token=${encodeURIComponent(rawToken)}`,
    };
  });

  await biometricRepo.createEnrollmentTokensBulk(
    prepared.map((p) => ({ userId: p.user.id, tokenHash: p.tokenHash, expiresAt: p.expiresAt }))
  );

  // Dispatch emails asynchronously so 1,000-user bulk imports return immediately
  setImmediate(async () => {
    for (const item of prepared) {
      try {
        await emailService.sendBiometricRegistrationEmail({
          to: item.user.email,
          fullName: item.user.full_name,
          roleName: item.user.role_name,
          registrationUrl: item.registrationUrl,
        });
      } catch (err) {
        console.error(`Bulk biometric email failed for ${item.user.email}:`, err.message);
      }
    }
  });

  return {
    queued: prepared.length,
    mode: env.smtpHost ? 'smtp_background' : 'dev_preview_background',
  };
}

module.exports = {
  issueEnrollmentEmailForUser,
  issueEnrollmentEmailsForBulkUsers,
  getEnrollmentTokenDetails,
  registerFaceBiometrics,
  verifyFaceForLoginSession,
  cosineSimilarity,
};
