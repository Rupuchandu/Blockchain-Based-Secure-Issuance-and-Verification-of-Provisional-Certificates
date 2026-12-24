<<<<<<< HEAD
-- Migration 008: Face biometric descriptor storage for ISSUER and HOLDER authentication.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS face_descriptor JSONB,
  ADD COLUMN IF NOT EXISTS face_registered_at TIMESTAMPTZ;
=======
-- 008_face_biometrics.sql
-- Store enrolled facial biometric descriptors, email registration QR tokens,
-- and cross-device QR biometric login verification sessions.

CREATE TABLE IF NOT EXISTS user_biometrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  descriptor JSONB NOT NULL,
  descriptor_hash VARCHAR(64) NOT NULL,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biometric_enrollment_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biometric_login_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_reference VARCHAR(128) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_hash VARCHAR(64) NOT NULL,
  intended_role VARCHAR(16) NOT NULL CHECK (intended_role IN ('ISSUER', 'HOLDER')),
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'FAILED', 'EXPIRED')),
  similarity_score NUMERIC(5, 4),
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_biometric_tokens_user_id ON biometric_enrollment_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_biometric_login_ref ON biometric_login_sessions(request_reference);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

INSERT INTO schema_migrations (version)
VALUES ('008_face_biometrics')
ON CONFLICT (version) DO NOTHING;
