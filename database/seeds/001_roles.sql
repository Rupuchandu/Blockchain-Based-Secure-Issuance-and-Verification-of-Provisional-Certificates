-- Mandatory baseline roles seed (safe for all environments)
INSERT INTO roles (role_name, description)
VALUES
  ('ADMIN', 'Authorized college or examination cell administrator managing users, roles, monitoring, and institutional settings.'),
  ('ISSUER', 'Authorized examination cell officer managing certificate templates and issuing verifiable provisional certificates.'),
  ('HOLDER', 'Graduating student who receives, downloads, and shares issued provisional certificates.'),
  ('VERIFIER', 'Employer, recruiter, or university admission officer verifying provisional certificates via QR codes or deep links.')
ON CONFLICT (role_name) DO UPDATE SET description = EXCLUDED.description;
