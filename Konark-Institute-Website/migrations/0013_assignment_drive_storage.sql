-- Step 7: Google Drive becomes an explicit supported provider for private assignment files.
DROP INDEX IF EXISTS ux_d1_assignment_submission_submission_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_assignment_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_student_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_user_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_subject_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_faculty_id;
DROP INDEX IF EXISTS ix_d1_assignment_submission_status;
DROP INDEX IF EXISTS ix_d1_assignment_submission_evaluated_by;

CREATE TABLE d1_assignment_submission_v13 (
  id TEXT PRIMARY KEY NOT NULL,
  submission_id TEXT,
  assignment_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  attempt REAL DEFAULT 1,
  file_name TEXT,
  file_url TEXT,
  storage_reference TEXT,
  storage_provider TEXT DEFAULT 'GOOGLE_DRIVE' CHECK (storage_provider IS NULL OR storage_provider IN ('firebase','local','LOCAL_TERMUX_STORAGE','REMOTE_TERMUX_STORAGE','termux','GOOGLE_DRIVE')),
  storage_path TEXT DEFAULT '',
  file_size REAL DEFAULT 0,
  mime_type TEXT,
  external_link TEXT,
  text_response TEXT,
  submitted_at TEXT,
  status TEXT DEFAULT 'SUBMITTED',
  marks REAL,
  feedback TEXT DEFAULT '',
  evaluated_by TEXT,
  evaluated_at TEXT,
  late_submission INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (assignment_id) REFERENCES d1_assignment(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (user_id) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (evaluated_by) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL
);
INSERT INTO d1_assignment_submission_v13 (
 id,submission_id,assignment_id,student_id,user_id,subject_id,faculty_id,attempt,file_name,file_url,storage_reference,storage_provider,storage_path,file_size,mime_type,external_link,text_response,submitted_at,status,marks,feedback,evaluated_by,evaluated_at,late_submission,created_at,updated_at
)
SELECT id,submission_id,assignment_id,student_id,user_id,subject_id,faculty_id,attempt,file_name,file_url,storage_reference,storage_provider,storage_path,file_size,mime_type,external_link,text_response,submitted_at,status,marks,feedback,evaluated_by,evaluated_at,late_submission,created_at,updated_at
FROM d1_assignment_submission;
DROP TABLE d1_assignment_submission;
ALTER TABLE d1_assignment_submission_v13 RENAME TO d1_assignment_submission;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_submission_submission_id ON d1_assignment_submission(submission_id) WHERE submission_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_submission_assignment_student_attempt ON d1_assignment_submission(assignment_id,student_id,attempt);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_assignment_id ON d1_assignment_submission(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_student_id ON d1_assignment_submission(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_faculty_status ON d1_assignment_submission(faculty_id,status);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_student_submitted ON d1_assignment_submission(student_id,submitted_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_submitted_at ON d1_assignment_submission(submitted_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_status_due ON d1_assignment(status,due_date);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_class_subject ON d1_assignment(program_id,branch_id,semester_id,section,subject_id,status);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_faculty_due ON d1_assignment(faculty_id,due_date,status);
