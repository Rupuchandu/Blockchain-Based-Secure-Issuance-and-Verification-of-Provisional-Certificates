-- CertVerify PostgreSQL Schema Migration 002
-- Fixes TIMESTAMPTZ default expressions from (NOW() AT TIME ZONE 'UTC') to NOW().
-- Reason: In PostgreSQL, (NOW() AT TIME ZONE 'UTC') returns a naive TIMESTAMP WITHOUT TIME ZONE.
-- Storing it into a TIMESTAMPTZ column on a non-UTC server (e.g., Asia/Calcutta UTC+05:30)
-- reinterprets the UTC wall clock as local time and shifts stored timestamps by the offset.
-- Plain NOW() returns an exact TIMESTAMPTZ instant stored internally in UTC.

ALTER TABLE schema_migrations ALTER COLUMN applied_at SET DEFAULT NOW();
ALTER TABLE roles ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE institutions ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE institutions ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE users ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE users ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE student_profiles ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE student_profiles ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE certificate_templates ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE certificate_templates ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE credentials ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE credentials ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE blockchain_records ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE blockchain_records ALTER COLUMN updated_at SET DEFAULT NOW();
ALTER TABLE credential_shares ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE verification_logs ALTER COLUMN verified_at SET DEFAULT NOW();
ALTER TABLE failed_verification_logs ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE authentication_challenges ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE sessions ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE audit_logs ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE notifications ALTER COLUMN created_at SET DEFAULT NOW();

INSERT INTO schema_migrations (version)
VALUES ('002_fix_utc_defaults')
ON CONFLICT (version) DO NOTHING;
