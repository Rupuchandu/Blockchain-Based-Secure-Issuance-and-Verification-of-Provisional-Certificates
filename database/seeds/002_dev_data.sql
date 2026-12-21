-- Optional DEVELOPMENT-ONLY sample seed data
-- Do NOT execute in production environments.
-- Populates sample institution, four role accounts with development DIDs, student profile, and an active certificate template.

INSERT INTO institutions (institution_name, institution_code, address, logo_reference, issuer_did, status)
VALUES (
  'National Institute of Technology',
  'NIT-001',
  'Academic Campus, Sector 12, Tech City 560001',
  '',
  'did:indy:bcovrin:test:DevIssuerNIT001Did987654321',
  'ACTIVE'
)
ON CONFLICT (institution_code) DO UPDATE
  SET issuer_did = COALESCE(institutions.issuer_did, EXCLUDED.issuer_did);

WITH inst AS (
  SELECT id FROM institutions WHERE institution_code = 'NIT-001' LIMIT 1
),
r_admin AS (SELECT id FROM roles WHERE role_name = 'ADMIN' LIMIT 1),
r_issuer AS (SELECT id FROM roles WHERE role_name = 'ISSUER' LIMIT 1),
r_holder AS (SELECT id FROM roles WHERE role_name = 'HOLDER' LIMIT 1),
r_verifier AS (SELECT id FROM roles WHERE role_name = 'VERIFIER' LIMIT 1)
INSERT INTO users (full_name, email, did, role_id, institution_id, account_status)
VALUES
  ('Dr. Rajesh Kumar (Dev Admin)', 'admin@nit.edu', 'did:indy:bcovrin:test:DevAdminDid000000000001', (SELECT id FROM r_admin), (SELECT id FROM inst), 'ACTIVE'),
  ('Prof. Anita Sharma (Dev Issuer)', 'issuer@nit.edu', 'did:indy:bcovrin:test:DevIssuerNIT001Did987654321', (SELECT id FROM r_issuer), (SELECT id FROM inst), 'ACTIVE'),
  ('Aarav Patel (Dev Student)', 'aarav.patel@nit.edu', 'did:indy:bcovrin:test:DevHolderDid000000000003', (SELECT id FROM r_holder), (SELECT id FROM inst), 'ACTIVE'),
  ('Sneha Reddy (Dev Student)', 'sneha.reddy@nit.edu', 'did:indy:bcovrin:test:DevHolderDid000000000005', (SELECT id FROM r_holder), (SELECT id FROM inst), 'ACTIVE'),
  ('Priya Nair (Dev Verifier)', 'verifier@techcorp.example', 'did:indy:bcovrin:test:DevVerifierDid0000000004', (SELECT id FROM r_verifier), NULL, 'ACTIVE')
ON CONFLICT DO NOTHING;

INSERT INTO student_profiles (
  user_id, institution_id, roll_number, registration_number,
  degree, branch, academic_year, graduation_year, cgpa
)
SELECT
  u.id,
  i.id,
  '2022CS1042',
  'REG-2022-88410',
  'Bachelor of Technology',
  'Computer Science & Engineering',
  '2022-2026',
  2026,
  9.18
FROM users u
CROSS JOIN institutions i
WHERE u.email = 'aarav.patel@nit.edu'
  AND i.institution_code = 'NIT-001'
ON CONFLICT (institution_id, roll_number) DO NOTHING;

INSERT INTO student_profiles (
  user_id, institution_id, roll_number, registration_number,
  degree, branch, academic_year, graduation_year, cgpa
)
SELECT
  u.id,
  i.id,
  '2022EC1087',
  'REG-2022-88542',
  'Bachelor of Technology',
  'Electronics & Communication Engineering',
  '2022-2026',
  2026,
  8.92
FROM users u
CROSS JOIN institutions i
WHERE u.email = 'sneha.reddy@nit.edu'
  AND i.institution_code = 'NIT-001'
ON CONFLICT DO NOTHING;

INSERT INTO certificate_templates (
  institution_id, created_by, template_name, description, template_configuration, version, status
)
SELECT
  i.id,
  u.id,
  'B.Tech Provisional Degree Certificate (Standard)',
  'Official provisional certificate template for graduating undergraduate engineering students.',
  jsonb_build_object(
    'certificateTitle', 'Provisional Degree Certificate',
    'institutionName', 'National Institute of Technology',
    'institutionAddress', 'Academic Campus, Sector 12, Tech City 560001',
    'institutionLogo', '',
    'issuerName', 'Prof. Anita Sharma',
    'issuerDesignation', 'Controller of Examinations',
    'signatureLabel', 'Controller of Examinations, NIT',
    'validityMonths', 12,
    'description', 'This is to certify that the above-named candidate has fulfilled all academic requirements prescribed by the Senate for the award of the degree pending convocation.',
    'accentColor', '#2563EB',
    'fields', jsonb_build_array(
      'studentName', 'rollNumber', 'registrationNumber', 'degree', 'branch',
      'academicYear', 'graduationYear', 'cgpa', 'issuanceDate', 'validityPeriod'
    )
  ),
  1,
  'ACTIVE'
FROM institutions i
JOIN users u ON u.email = 'issuer@nit.edu'
WHERE i.institution_code = 'NIT-001'
  AND NOT EXISTS (
    SELECT 1 FROM certificate_templates ct WHERE ct.template_name = 'B.Tech Provisional Degree Certificate (Standard)'
  );
