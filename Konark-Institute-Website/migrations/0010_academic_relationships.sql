-- Step 4 continuation: normalize legacy array relationships.
CREATE TABLE IF NOT EXISTS d1_department_programs (
  department_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (department_id, program_id),
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON DELETE CASCADE,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_d1_department_programs_program ON d1_department_programs(program_id);

CREATE TABLE IF NOT EXISTS d1_curriculum_subjects (
  curriculum_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (curriculum_id, subject_id),
  FOREIGN KEY (curriculum_id) REFERENCES d1_curriculum(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_subjects_subject ON d1_curriculum_subjects(subject_id);

-- Backfill the single-value legacy columns where present.
INSERT OR IGNORE INTO d1_department_programs (department_id, program_id)
SELECT id, program_ids FROM d1_department WHERE program_ids IS NOT NULL AND trim(program_ids) <> '';
INSERT OR IGNORE INTO d1_curriculum_subjects (curriculum_id, subject_id, position)
SELECT id, subjects, 0 FROM d1_curriculum WHERE subjects IS NOT NULL AND trim(subjects) <> '';
