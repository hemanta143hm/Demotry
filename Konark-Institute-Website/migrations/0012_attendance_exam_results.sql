-- Step 6: enforce source-model uniqueness and add operational query indexes.
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_attendance_student_subject_section_year_sem_date ON d1_attendance(student_id, subject_id, section, academic_year_id, semester_id, attendance_date);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_marks_student_exam_subject_attempt ON d1_marks(student_id, examination_id, subject_id, attempt);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_assignment_date_status ON d1_attendance(assignment_id, attendance_date, status);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_class_date ON d1_attendance(program_id, branch_id, semester_id, section, attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_student_view ON d1_exam_schedule(program_id, branch_id, semester_id, exam_date, status);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room_date_status ON d1_exam_schedule(room_id, exam_date, status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_exam_subject_status ON d1_marks(examination_id, subject_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_student_status ON d1_marks(student_id, status);
