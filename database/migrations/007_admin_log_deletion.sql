-- 007_admin_log_deletion.sql
-- Allow authorized admin deletion of verification_logs, failed_verification_logs, and audit_logs
-- while still preventing any in-place UPDATE tampering on failed_verification_logs and audit_logs.

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_immutable_log_mutation();

DROP TRIGGER IF EXISTS trg_failed_verification_logs_immutable ON failed_verification_logs;
CREATE TRIGGER trg_failed_verification_logs_immutable
BEFORE UPDATE ON failed_verification_logs
FOR EACH ROW EXECUTE FUNCTION prevent_immutable_log_mutation();

INSERT INTO schema_migrations (version)
VALUES ('007_admin_log_deletion')
ON CONFLICT (version) DO NOTHING;
