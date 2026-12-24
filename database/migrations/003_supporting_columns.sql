-- CertVerify PostgreSQL Schema Migration 003
-- Additive, non-destructive enhancements:
--   1. sessions.last_activity_at: tracks most recent authenticated request per session.
--   2. notifications.read_at: records exact UTC timestamp when a notification was marked read.
--   3. Additional lookup indexes on frequently filtered identifier columns.

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_student_profiles_roll_number ON student_profiles(roll_number);
CREATE INDEX IF NOT EXISTS idx_student_profiles_reg_number ON student_profiles(registration_number);
CREATE INDEX IF NOT EXISTS idx_student_profiles_institution_id ON student_profiles(institution_id);
CREATE INDEX IF NOT EXISTS idx_credentials_template_id ON credentials(template_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);

INSERT INTO schema_migrations (version)
VALUES ('003_supporting_columns')
ON CONFLICT (version) DO NOTHING;
