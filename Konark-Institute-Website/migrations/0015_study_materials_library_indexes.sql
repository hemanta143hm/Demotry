-- Step 11: D1 query indexes for study-material access and library circulation.
CREATE INDEX IF NOT EXISTS ix_d1_study_material_student_catalog
  ON d1_study_material(program_id, branch_id, academic_year_id, semester_id, visibility, status, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_faculty_catalog
  ON d1_study_material(faculty_id, status, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_drive_reference
  ON d1_study_material(storage_reference);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_member_status
  ON d1_library_transaction(user_id, status, issue_date);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_overdue
  ON d1_library_transaction(status, due_date);
CREATE INDEX IF NOT EXISTS ix_d1_library_book_catalog
  ON d1_library_book(status, category, title);
