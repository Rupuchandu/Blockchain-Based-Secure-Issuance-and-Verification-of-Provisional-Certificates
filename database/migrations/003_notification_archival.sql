ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_notifications_active_user
  ON notifications (user_id, created_at DESC)
  WHERE archived_at IS NULL;

INSERT INTO schema_migrations (version)
VALUES ('003_notification_archival')
ON CONFLICT (version) DO NOTHING;
