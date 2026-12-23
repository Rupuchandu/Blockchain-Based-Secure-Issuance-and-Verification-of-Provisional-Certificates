ALTER TABLE users
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_active_records
  ON users (created_at DESC)
  WHERE archived_at IS NULL;

INSERT INTO schema_migrations (version)
VALUES ('002_user_archival')
ON CONFLICT (version) DO NOTHING;
