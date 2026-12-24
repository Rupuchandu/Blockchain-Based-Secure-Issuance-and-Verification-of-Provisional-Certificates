-- CertVerify PostgreSQL Schema Migration 005
-- Adds nullable password_hash column to users for ADMIN email/password authentication.
-- Other roles (ISSUER, HOLDER, VERIFIER) continue to use passwordless DID/VC challenge-response login.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

INSERT INTO schema_migrations (version)
VALUES ('005_admin_password_login')
ON CONFLICT (version) DO NOTHING;
