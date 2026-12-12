-- Normalized fields for the migrated AcademicYear controller. Additive only.
ALTER TABLE academic_years ADD COLUMN academic_year_id TEXT;
ALTER TABLE academic_years ADD COLUMN name TEXT;
ALTER TABLE academic_years ADD COLUMN start_date TEXT;
ALTER TABLE academic_years ADD COLUMN end_date TEXT;
ALTER TABLE academic_years ADD COLUMN status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE'));
ALTER TABLE academic_years ADD COLUMN is_current INTEGER NOT NULL DEFAULT 0 CHECK (is_current IN (0,1));
ALTER TABLE academic_years ADD COLUMN created_by TEXT;
ALTER TABLE academic_years ADD COLUMN updated_by TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ux_academic_years_academic_year_id ON academic_years(academic_year_id) WHERE academic_year_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_academic_years_name ON academic_years(name) WHERE name IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_academic_years_single_current ON academic_years(is_current) WHERE is_current = 1;
CREATE INDEX IF NOT EXISTS idx_academic_years_start_date ON academic_years(start_date DESC);
