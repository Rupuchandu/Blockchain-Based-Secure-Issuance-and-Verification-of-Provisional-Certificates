-- CertVerify PostgreSQL Schema Migration 006
-- Adds verifier registration & admin approval workflow:
--   1. Extends users.account_status CHECK constraint to include 'PENDING' and 'REJECTED'.
--   2. Creates verifier_profiles table for organization details submitted during verifier sign-up.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_account_status_check;
ALTER TABLE users
  ADD CONSTRAINT users_account_status_check
  CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING', 'REJECTED'));

CREATE TABLE IF NOT EXISTS verifier_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  mobile_number VARCHAR(32) NOT NULL DEFAULT '',
  organization_name VARCHAR(255) NOT NULL,
  organization_type VARCHAR(128) NOT NULL,
  designation VARCHAR(128) NOT NULL,
  organization_address TEXT NOT NULL DEFAULT '',
  organization_website VARCHAR(255) NOT NULL DEFAULT '',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verifier_profiles_org_name ON verifier_profiles(organization_name);

INSERT INTO schema_migrations (version)
VALUES ('006_verifier_registration')
ON CONFLICT (version) DO NOTHING;
