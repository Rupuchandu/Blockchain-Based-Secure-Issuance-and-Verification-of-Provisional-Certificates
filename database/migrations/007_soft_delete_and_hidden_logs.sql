-- Migration 007: Support safe delete/hide for credentials (when referenced by
-- immutable failed_verification_logs) and admin log tables without modifying
-- immutable audit_logs / failed_verification_logs triggers.

ALTER TABLE credentials
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE verification_logs
  ADD COLUMN IF NOT EXISTS admin_deleted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS hidden_log_records (
  log_type VARCHAR(32) NOT NULL CHECK (log_type IN ('AUDIT_LOG', 'FAILED_VERIFICATION_LOG')),
  record_id UUID NOT NULL,
  hidden_by UUID REFERENCES users(id) ON DELETE SET NULL,
  hidden_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  PRIMARY KEY (log_type, record_id)
);

CREATE INDEX IF NOT EXISTS idx_hidden_log_records_type
  ON hidden_log_records (log_type, record_id);

CREATE INDEX IF NOT EXISTS idx_credentials_not_deleted
  ON credentials (created_at DESC)
  WHERE deleted_at IS NULL;

INSERT INTO schema_migrations (version)
VALUES ('007_soft_delete_and_hidden_logs')
ON CONFLICT (version) DO NOTHING;
