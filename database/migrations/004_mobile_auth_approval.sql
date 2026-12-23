-- Add short-lived, two-device authentication approval to existing challenges.
ALTER TABLE authentication_challenges
  ADD COLUMN IF NOT EXISTS target_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS mobile_token_hash CHAR(64),
  ADD COLUMN IF NOT EXISTS poll_token_hash CHAR(64),
  ADD COLUMN IF NOT EXISTS challenge_value TEXT,
  ADD COLUMN IF NOT EXISTS proof_request JSONB,
  ADD COLUMN IF NOT EXISTS verified_did VARCHAR(255),
  ADD COLUMN IF NOT EXISTS qr_status VARCHAR(16);

CREATE INDEX IF NOT EXISTS idx_auth_challenges_mobile_token
  ON authentication_challenges(mobile_token_hash)
  WHERE mobile_token_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_auth_challenges_poll_token
  ON authentication_challenges(request_reference, poll_token_hash)
  WHERE poll_token_hash IS NOT NULL;

INSERT INTO schema_migrations (version)
VALUES ('004_mobile_auth_approval')
ON CONFLICT (version) DO NOTHING;
