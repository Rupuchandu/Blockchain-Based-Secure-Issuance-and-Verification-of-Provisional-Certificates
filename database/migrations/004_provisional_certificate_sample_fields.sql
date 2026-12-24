-- CertVerify PostgreSQL Schema Migration 004
-- Adds institutional header/asset metadata, student provisional certificate metadata
-- (with masked Aadhaar ONLY — never store raw full Aadhaar numbers), sequential PC numbering,
-- barcode value, PDF storage reference, and PDF SHA-256 hash.
-- Fully additive & non-destructive; preserves all existing rows and relationships.

CREATE SEQUENCE IF NOT EXISTS pc_number_seq START WITH 1001 INCREMENT BY 1 NO MAXVALUE CACHE 1;

-- Extend institutions with configurable provisional certificate header & asset fields
ALTER TABLE institutions
  ADD COLUMN IF NOT EXISTS autonomous_status VARCHAR(128) NOT NULL DEFAULT '(AUTONOMOUS)',
  ADD COLUMN IF NOT EXISTS accreditation_info TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS affiliated_university VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(24) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS emblem_reference TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS controller_signature_reference TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS principal_signature_reference TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS official_seal_left_reference TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS official_seal_right_reference TEXT NOT NULL DEFAULT '';

-- Extend student_profiles with provisional certificate student & academic metadata
ALTER TABLE student_profiles
  ADD COLUMN IF NOT EXISTS father_name VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mother_name VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS gender VARCHAR(24) NOT NULL DEFAULT 'UNSPECIFIED',
  ADD COLUMN IF NOT EXISTS aadhaar_masked VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS photo_reference TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS medium_of_instruction VARCHAR(64) NOT NULL DEFAULT 'English',
  ADD COLUMN IF NOT EXISTS exam_month VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS exam_year INTEGER,
  ADD COLUMN IF NOT EXISTS class_division VARCHAR(64) NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_profiles_gender'
  ) THEN
    ALTER TABLE student_profiles
      ADD CONSTRAINT chk_student_profiles_gender
      CHECK (gender IN ('MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_student_profiles_exam_year'
  ) THEN
    ALTER TABLE student_profiles
      ADD CONSTRAINT chk_student_profiles_exam_year
      CHECK (exam_year IS NULL OR exam_year BETWEEN 1950 AND 2100);
  END IF;
END $$;

-- Extend credentials with PC number, barcode value, examination metadata, and immutable PDF references
ALTER TABLE credentials
  ADD COLUMN IF NOT EXISTS pc_number VARCHAR(64),
  ADD COLUMN IF NOT EXISTS barcode_value VARCHAR(128),
  ADD COLUMN IF NOT EXISTS pdf_storage_reference TEXT,
  ADD COLUMN IF NOT EXISTS pdf_sha256_hash CHAR(64),
  ADD COLUMN IF NOT EXISTS exam_month VARCHAR(32),
  ADD COLUMN IF NOT EXISTS exam_year INTEGER,
  ADD COLUMN IF NOT EXISTS class_division VARCHAR(64),
  ADD COLUMN IF NOT EXISTS medium_of_instruction VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_credentials_pc_number_unique
  ON credentials(pc_number)
  WHERE pc_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_credentials_barcode_value
  ON credentials(barcode_value)
  WHERE barcode_value IS NOT NULL;

INSERT INTO schema_migrations (version)
VALUES ('004_provisional_certificate_sample_fields')
ON CONFLICT (version) DO NOTHING;
