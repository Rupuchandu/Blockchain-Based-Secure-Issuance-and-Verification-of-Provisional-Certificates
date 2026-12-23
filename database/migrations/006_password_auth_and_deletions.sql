-- Migration 006: Email/password authentication for all roles, partial unique
-- constraints for archived users so email/DID can be re-enrolled after deletion,
-- and per-role deletion/hide columns for records linked to immutable logs.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Replace table-level UNIQUE constraints on email/did with partial unique indexes
-- scoped to non-archived users so deleted/archived users can be re-enrolled cleanly.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_did_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_active_email_unique
  ON users (LOWER(email))
  WHERE archived_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_active_did_unique
  ON users (did)
  WHERE did IS NOT NULL AND archived_at IS NULL;

-- Soft-hide flags for records that cannot always be hard-deleted because of
-- institutional or immutable audit references.
ALTER TABLE credentials
  ADD COLUMN IF NOT EXISTS holder_deleted_at TIMESTAMPTZ;

ALTER TABLE certificate_templates
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE verification_logs
  ADD COLUMN IF NOT EXISTS hidden_by_verifier_at TIMESTAMPTZ;

INSERT INTO schema_migrations (version)
VALUES ('006_password_auth_and_deletions')
ON CONFLICT (version) DO NOTHING;
