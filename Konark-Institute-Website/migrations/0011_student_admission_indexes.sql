-- Step 5: query indexes for student, admission and backlog workflows.
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_status_created
  ON d1_admission_application(status, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_program_status
  ON d1_admission_application(program, status);
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_name
  ON d1_admission_application(full_name);
CREATE INDEX IF NOT EXISTS ix_d1_student_batch_status
  ON d1_student(batch, student_status);
CREATE INDEX IF NOT EXISTS ix_d1_student_roll_number
  ON d1_student(roll_number);
CREATE INDEX IF NOT EXISTS ix_d1_student_admission_number
  ON d1_student(admission_number);
