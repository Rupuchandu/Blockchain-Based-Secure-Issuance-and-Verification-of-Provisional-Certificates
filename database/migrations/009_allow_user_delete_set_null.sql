-- 009_allow_user_delete_set_null.sql
-- Allow PostgreSQL ON DELETE SET NULL referential actions on audit_logs (user_id)
-- and failed_verification_logs (verifier_id, credential_id) when deleting users or credentials,
-- while still blocking any tampering with immutable log fields.

CREATE OR REPLACE FUNCTION prevent_immutable_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME = 'audit_logs'
       AND NEW.user_id IS NULL
       AND OLD.user_id IS NOT NULL
       AND NEW.action = OLD.action
       AND NEW.resource_type = OLD.resource_type
       AND NEW.resource_id IS NOT DISTINCT FROM OLD.resource_id
       AND NEW.result = OLD.result
       AND NEW.metadata = OLD.metadata
       AND NEW.created_at = OLD.created_at THEN
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'failed_verification_logs'
       AND (NEW.verifier_id IS NULL OR NEW.verifier_id = OLD.verifier_id)
       AND (NEW.credential_id IS NULL OR NEW.credential_id = OLD.credential_id)
       AND NEW.verification_log_id = OLD.verification_log_id
       AND NEW.failure_reason = OLD.failure_reason
       AND NEW.failure_category = OLD.failure_category
       AND NEW.correlation_id = OLD.correlation_id
       AND NEW.diagnostic_info = OLD.diagnostic_info
       AND NEW.created_at = OLD.created_at THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Audit and failed verification log records are immutable and cannot be modified.';
END;
$$ LANGUAGE plpgsql;

INSERT INTO schema_migrations (version)
VALUES ('009_allow_user_delete_set_null')
ON CONFLICT (version) DO NOTHING;
