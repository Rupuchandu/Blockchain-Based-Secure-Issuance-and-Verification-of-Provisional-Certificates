-- CertVerify PostgreSQL Schema Migration 001
-- All timestamps are stored consistently in UTC (TIMESTAMPTZ).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Migration tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 2: roles
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_name VARCHAR(32) NOT NULL UNIQUE CHECK (role_name IN ('ADMIN', 'ISSUER', 'HOLDER', 'VERIFIER')),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 3: institutions
CREATE TABLE IF NOT EXISTS institutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_name VARCHAR(255) NOT NULL,
  institution_code VARCHAR(64) NOT NULL UNIQUE,
  address TEXT NOT NULL DEFAULT '',
  logo_reference TEXT DEFAULT '',
  issuer_did VARCHAR(255),
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 1: users (passwordless: no password columns)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  did VARCHAR(255) UNIQUE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  institution_id UUID REFERENCES institutions(id) ON DELETE SET NULL,
  account_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  last_login_at TIMESTAMPTZ
);

-- Table 4: student_profiles
CREATE TABLE IF NOT EXISTS student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE RESTRICT,
  roll_number VARCHAR(64) NOT NULL,
  registration_number VARCHAR(64) NOT NULL,
  degree VARCHAR(128) NOT NULL,
  branch VARCHAR(128) NOT NULL,
  academic_year VARCHAR(32) NOT NULL,
  graduation_year INTEGER NOT NULL CHECK (graduation_year BETWEEN 1950 AND 2100),
  cgpa NUMERIC(4,2) NOT NULL CHECK (cgpa >= 0.00 AND cgpa <= 10.00),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  UNIQUE (institution_id, roll_number),
  UNIQUE (institution_id, registration_number)
);

-- Table 5: certificate_templates
CREATE TABLE IF NOT EXISTS certificate_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  template_name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  template_configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED', 'DRAFT')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 6: credentials
CREATE TABLE IF NOT EXISTS credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_identifier VARCHAR(128) NOT NULL UNIQUE,
  template_id UUID NOT NULL REFERENCES certificate_templates(id) ON DELETE RESTRICT,
  template_version INTEGER NOT NULL CHECK (template_version >= 1),
  issuer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  holder_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  institution_id UUID NOT NULL REFERENCES institutions(id) ON DELETE RESTRICT,
  issuer_did VARCHAR(255) NOT NULL,
  schema_reference VARCHAR(255) NOT NULL,
  credential_definition_reference VARCHAR(255) NOT NULL,
  credential_hash CHAR(64) NOT NULL,
  credential_reference VARCHAR(255) NOT NULL,
  credential_claims JSONB NOT NULL DEFAULT '{}'::jsonb,
  template_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key VARCHAR(128) UNIQUE,
  issued_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  credential_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT' CHECK (
    credential_status IN (
      'DRAFT',
      'ISSUANCE_PENDING',
      'ISSUED',
      'DELIVERY_PENDING',
      'DELIVERED',
      'EXPIRED',
      'REVOKED',
      'FAILED'
    )
  ),
  delivery_status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (
    delivery_status IN ('PENDING', 'DELIVERED', 'FAILED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 7: blockchain_records
CREATE TABLE IF NOT EXISTS blockchain_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL,
  operation_type VARCHAR(48) NOT NULL CHECK (
    operation_type IN (
      'DID_REGISTER',
      'SCHEMA_REGISTER',
      'CRED_DEF_REGISTER',
      'CREDENTIAL_ISSUE',
      'CREDENTIAL_VERIFY',
      'CREDENTIAL_REVOKE',
      'HEALTH_CHECK'
    )
  ),
  network_name VARCHAR(64) NOT NULL,
  ledger_reference VARCHAR(255) NOT NULL,
  operation_status VARCHAR(32) NOT NULL CHECK (
    operation_status IN ('PENDING', 'CONFIRMED', 'FAILED', 'SIMULATED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 8: credential_shares
CREATE TABLE IF NOT EXISTS credential_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
  holder_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  sharing_method VARCHAR(24) NOT NULL CHECK (sharing_method IN ('QR_CODE', 'DEEP_LINK')),
  expires_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  revoked_at TIMESTAMPTZ
);

-- Table 9: verification_logs
CREATE TABLE IF NOT EXISTS verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL,
  verifier_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  verification_method VARCHAR(24) NOT NULL CHECK (verification_method IN ('QR_CODE', 'DEEP_LINK', 'PRESENTATION')),
  verification_status VARCHAR(48) NOT NULL CHECK (
    verification_status IN (
      'VALID',
      'INVALID_TAMPERED',
      'INVALID_EXPIRED',
      'INVALID_REVOKED',
      'INVALID_NOT_FOUND',
      'INVALID_UNTRUSTED_ISSUER',
      'INVALID_INVALID_PROOF',
      'VERIFICATION_UNAVAILABLE'
    )
  ),
  signature_status VARCHAR(24) NOT NULL CHECK (signature_status IN ('VALID', 'INVALID', 'UNCHECKED', 'UNAVAILABLE')),
  integrity_status VARCHAR(24) NOT NULL CHECK (integrity_status IN ('VALID', 'INVALID', 'UNCHECKED', 'UNAVAILABLE')),
  expiration_status VARCHAR(24) NOT NULL CHECK (expiration_status IN ('VALID', 'EXPIRED', 'UNCHECKED')),
  revocation_status VARCHAR(24) NOT NULL CHECK (revocation_status IN ('ACTIVE', 'REVOKED', 'UNSUPPORTED', 'UNCHECKED', 'UNAVAILABLE')),
  failure_reason TEXT,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 10: failed_verification_logs (append-only)
CREATE TABLE IF NOT EXISTS failed_verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_log_id UUID NOT NULL REFERENCES verification_logs(id) ON DELETE RESTRICT,
  credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL,
  verifier_id UUID REFERENCES users(id) ON DELETE SET NULL,
  failure_reason TEXT NOT NULL,
  failure_category VARCHAR(48) NOT NULL CHECK (
    failure_category IN (
      'TAMPERED_CREDENTIAL',
      'EXPIRED_CREDENTIAL',
      'REVOKED_CREDENTIAL',
      'UNKNOWN_CREDENTIAL',
      'INVALID_DIGITAL_SIGNATURE',
      'UNTRUSTED_ISSUER',
      'INVALID_PROOF',
      'EXPIRED_SHARING_LINK',
      'INVALID_QR_CODE',
      'BLOCKCHAIN_SERVICE_UNAVAILABLE',
      'UNAUTHORIZED_ACCESS'
    )
  ),
  correlation_id UUID NOT NULL DEFAULT gen_random_uuid(),
  diagnostic_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 11: authentication_challenges
CREATE TABLE IF NOT EXISTS authentication_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_hash CHAR(64) NOT NULL UNIQUE,
  request_reference VARCHAR(255) NOT NULL,
  intended_role VARCHAR(32) NOT NULL CHECK (intended_role IN ('ADMIN', 'ISSUER', 'HOLDER', 'VERIFIER')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 12: sessions
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_token_hash CHAR(64) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf_token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
  revoked_at TIMESTAMPTZ
);

-- Table 13: audit_logs (append-only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(128) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128),
  result VARCHAR(24) NOT NULL CHECK (result IN ('SUCCESS', 'FAILURE', 'DENIED')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Table 14: notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  notification_type VARCHAR(24) NOT NULL DEFAULT 'INFO' CHECK (notification_type IN ('INFO', 'SUCCESS', 'WARNING', 'ERROR')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_institution_id ON users(institution_id);
CREATE INDEX IF NOT EXISTS idx_users_account_status ON users(account_status);
CREATE INDEX IF NOT EXISTS idx_templates_institution_status ON certificate_templates(institution_id, status);
CREATE INDEX IF NOT EXISTS idx_credentials_issuer_id ON credentials(issuer_id);
CREATE INDEX IF NOT EXISTS idx_credentials_holder_id ON credentials(holder_id);
CREATE INDEX IF NOT EXISTS idx_credentials_institution_id ON credentials(institution_id);
CREATE INDEX IF NOT EXISTS idx_credentials_status ON credentials(credential_status);
CREATE INDEX IF NOT EXISTS idx_credentials_issued_at ON credentials(issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_blockchain_records_cred_id ON blockchain_records(credential_id);
CREATE INDEX IF NOT EXISTS idx_blockchain_records_created_at ON blockchain_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credential_shares_cred_id ON credential_shares(credential_id);
CREATE INDEX IF NOT EXISTS idx_credential_shares_holder_id ON credential_shares(holder_id);
CREATE INDEX IF NOT EXISTS idx_verification_logs_cred_id ON verification_logs(credential_id);
CREATE INDEX IF NOT EXISTS idx_verification_logs_verifier_id ON verification_logs(verifier_id);
CREATE INDEX IF NOT EXISTS idx_verification_logs_verified_at ON verification_logs(verified_at DESC);
CREATE INDEX IF NOT EXISTS idx_failed_verifications_created_at ON failed_verification_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_failed_verifications_category ON failed_verification_logs(failure_category);
CREATE INDEX IF NOT EXISTS idx_auth_challenges_expires_at ON authentication_challenges(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);

-- Prevent unauthorized modification or deletion of append-only audit & failure logs
CREATE OR REPLACE FUNCTION prevent_immutable_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit and failed verification log records are immutable and cannot be modified or deleted.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_immutable_log_mutation();

DROP TRIGGER IF EXISTS trg_failed_verification_logs_immutable ON failed_verification_logs;
CREATE TRIGGER trg_failed_verification_logs_immutable
BEFORE UPDATE OR DELETE ON failed_verification_logs
FOR EACH ROW EXECUTE FUNCTION prevent_immutable_log_mutation();

INSERT INTO schema_migrations (version)
VALUES ('001_initial_schema')
ON CONFLICT (version) DO NOTHING;
