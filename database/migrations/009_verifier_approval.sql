-- Migration 009: Verifier self-registration approval workflow.

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_account_status_check;

ALTER TABLE users
  ADD CONSTRAINT users_account_status_check
  CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_APPROVAL', 'REJECTED'));

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS organization_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS registration_notes TEXT;

INSERT INTO schema_migrations (version)
VALUES ('009_verifier_approval')
ON CONFLICT (version) DO NOTHING;
