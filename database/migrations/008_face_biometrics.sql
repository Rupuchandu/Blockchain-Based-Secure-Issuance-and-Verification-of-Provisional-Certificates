-- Migration 008: Face biometric descriptor storage for ISSUER and HOLDER authentication.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS face_descriptor JSONB,
  ADD COLUMN IF NOT EXISTS face_registered_at TIMESTAMPTZ;

INSERT INTO schema_migrations (version)
VALUES ('008_face_biometrics')
ON CONFLICT (version) DO NOTHING;
