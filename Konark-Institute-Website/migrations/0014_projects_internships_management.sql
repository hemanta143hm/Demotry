-- Step 8: Projects and internships operational indexes.
-- Existing normalized tables are preserved; no destructive rebuild or data loss.
CREATE INDEX IF NOT EXISTS ix_d1_project_student_status_created ON d1_project(student_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_project_mentor_review_created ON d1_project(mentor_faculty_id,review_status,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_project_academic_scope ON d1_project(program_id,branch_id,academic_year_id,semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_student_status_created ON d1_internship(student_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_internship_verification_created ON d1_internship(verification_status,created_at DESC);
CREATE INDEX IF NOT EXISTS ix_d1_internship_mentor_status ON d1_internship(mentor_faculty_id,status);
CREATE INDEX IF NOT EXISTS ix_d1_internship_academic_scope ON d1_internship(program_id,branch_id,academic_year_id,semester_id);
