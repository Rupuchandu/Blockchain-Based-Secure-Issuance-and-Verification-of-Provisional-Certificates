ALTER TABLE credentials
  ADD COLUMN IF NOT EXISTS ids_credential_exchange_id TEXT,
  ADD COLUMN IF NOT EXISTS ids_offer_short_url TEXT,
  ADD COLUMN IF NOT EXISTS ids_offer_status VARCHAR(64);

CREATE TABLE IF NOT EXISTS ids_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL,
  verifier_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  proof_record_id VARCHAR(255) NOT NULL UNIQUE,
  short_url TEXT NOT NULL,
  request_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  verified BOOLEAN,
  issuer_trusted BOOLEAN,
  verification_status VARCHAR(48),
  integrity_status VARCHAR(24),
  expiration_status VARCHAR(24),
  revocation_status VARCHAR(24),
  failure_reason TEXT,
  verification_log_id UUID REFERENCES verification_logs(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

CREATE INDEX IF NOT EXISTS idx_ids_verification_requests_verifier
  ON ids_verification_requests (verifier_id, created_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('005_ids_api_guide')
ON CONFLICT (version) DO NOTHING;
