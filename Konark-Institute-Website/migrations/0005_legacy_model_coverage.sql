-- KIST Portal legacy-model coverage expansion.
-- This migration is additive: no existing rows/tables are dropped or rewritten.
-- legacy_data_json preserves each original Mongoose document losslessly while feature-specific
-- normalized columns and Worker routes are migrated and verified in later releases.

ALTER TABLE users ADD COLUMN legacy_source_id TEXT;
ALTER TABLE users ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_legacy_source_id ON users(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE students ADD COLUMN legacy_source_id TEXT;
ALTER TABLE students ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_students_legacy_source_id ON students(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE faculty ADD COLUMN legacy_source_id TEXT;
ALTER TABLE faculty ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_faculty_legacy_source_id ON faculty(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE departments ADD COLUMN legacy_source_id TEXT;
ALTER TABLE departments ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_departments_legacy_source_id ON departments(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE subjects ADD COLUMN legacy_source_id TEXT;
ALTER TABLE subjects ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_subjects_legacy_source_id ON subjects(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE admissions ADD COLUMN legacy_source_id TEXT;
ALTER TABLE admissions ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_admissions_legacy_source_id ON admissions(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE study_materials ADD COLUMN legacy_source_id TEXT;
ALTER TABLE study_materials ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_study_materials_legacy_source_id ON study_materials(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE assignments ADD COLUMN legacy_source_id TEXT;
ALTER TABLE assignments ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_assignments_legacy_source_id ON assignments(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE assignment_submissions ADD COLUMN legacy_source_id TEXT;
ALTER TABLE assignment_submissions ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_assignment_submissions_legacy_source_id ON assignment_submissions(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE notices ADD COLUMN legacy_source_id TEXT;
ALTER TABLE notices ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_notices_legacy_source_id ON notices(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE attendance ADD COLUMN legacy_source_id TEXT;
ALTER TABLE attendance ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_legacy_source_id ON attendance(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE results ADD COLUMN legacy_source_id TEXT;
ALTER TABLE results ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_results_legacy_source_id ON results(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE audit_logs ADD COLUMN legacy_source_id TEXT;
ALTER TABLE audit_logs ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_audit_logs_legacy_source_id ON audit_logs(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE chat_messages ADD COLUMN legacy_source_id TEXT;
ALTER TABLE chat_messages ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_chat_messages_legacy_source_id ON chat_messages(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE placement_applications ADD COLUMN legacy_source_id TEXT;
ALTER TABLE placement_applications ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_placement_applications_legacy_source_id ON placement_applications(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

ALTER TABLE app_settings ADD COLUMN legacy_source_id TEXT;
ALTER TABLE app_settings ADD COLUMN legacy_data_json TEXT CHECK (legacy_data_json IS NULL OR json_valid(legacy_data_json));
CREATE UNIQUE INDEX IF NOT EXISTS ux_app_settings_legacy_source_id ON app_settings(legacy_source_id) WHERE legacy_source_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS academic_years (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academic_years_created_at ON academic_years(created_at);

CREATE TABLE IF NOT EXISTS backlogs (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_backlogs_created_at ON backlogs(created_at);

CREATE TABLE IF NOT EXISTS branches (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_branches_created_at ON branches(created_at);

CREATE TABLE IF NOT EXISTS brand_settings (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_brand_settings_created_at ON brand_settings(created_at);

CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at);

CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_conversations_created_at ON conversations(created_at);

CREATE TABLE IF NOT EXISTS cumulative_results (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cumulative_results_created_at ON cumulative_results(created_at);

CREATE TABLE IF NOT EXISTS curriculums (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_curriculums_created_at ON curriculums(created_at);

CREATE TABLE IF NOT EXISTS device_tokens (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_device_tokens_created_at ON device_tokens(created_at);

CREATE TABLE IF NOT EXISTS discussions (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_discussions_created_at ON discussions(created_at);

CREATE TABLE IF NOT EXISTS discussion_messages (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_discussion_messages_created_at ON discussion_messages(created_at);

CREATE TABLE IF NOT EXISTS event_registrations (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_registrations_created_at ON event_registrations(created_at);

CREATE TABLE IF NOT EXISTS exam_rooms (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_rooms_created_at ON exam_rooms(created_at);

CREATE TABLE IF NOT EXISTS exam_schedules (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_exam_schedules_created_at ON exam_schedules(created_at);

CREATE TABLE IF NOT EXISTS examinations (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_examinations_created_at ON examinations(created_at);

CREATE TABLE IF NOT EXISTS internships (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_internships_created_at ON internships(created_at);

CREATE TABLE IF NOT EXISTS library_books (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_library_books_created_at ON library_books(created_at);

CREATE TABLE IF NOT EXISTS library_transactions (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_library_transactions_created_at ON library_transactions(created_at);

CREATE TABLE IF NOT EXISTS marks (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_marks_created_at ON marks(created_at);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

CREATE TABLE IF NOT EXISTS notice_reads (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notice_reads_created_at ON notice_reads(created_at);

CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_created_at ON password_reset_tokens(created_at);

CREATE TABLE IF NOT EXISTS placement_drives (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_placement_drives_created_at ON placement_drives(created_at);

CREATE TABLE IF NOT EXISTS programs (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_programs_created_at ON programs(created_at);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at);

CREATE TABLE IF NOT EXISTS scholarships (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_scholarships_created_at ON scholarships(created_at);

CREATE TABLE IF NOT EXISTS scholarship_applications (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_scholarship_applications_created_at ON scholarship_applications(created_at);

CREATE TABLE IF NOT EXISTS semesters (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_semesters_created_at ON semesters(created_at);

CREATE TABLE IF NOT EXISTS semester_results (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_semester_results_created_at ON semester_results(created_at);

CREATE TABLE IF NOT EXISTS syllabi (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_syllabi_created_at ON syllabi(created_at);

CREATE TABLE IF NOT EXISTS teaching_assignments (
    id TEXT PRIMARY KEY,
    legacy_source_id TEXT UNIQUE,
    legacy_data_json TEXT NOT NULL CHECK (json_valid(legacy_data_json)),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_teaching_assignments_created_at ON teaching_assignments(created_at);

CREATE TABLE IF NOT EXISTS legacy_model_registry (
    model_name TEXT PRIMARY KEY,
    target_table TEXT NOT NULL,
    migration_mode TEXT NOT NULL DEFAULT 'JSON_ARCHIVE_PENDING_NORMALIZATION',
    notes TEXT
);

INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('AcademicYear','academic_years','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('AdmissionApplication','admissions','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Assignment','assignments','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('AssignmentSubmission','assignment_submissions','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Attendance','attendance','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('AuditLog','audit_logs','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Backlog','backlogs','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Branch','branches','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('BrandSetting','brand_settings','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('CampusEvent','events','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Event','events','ALIAS','Alias of CampusEvent');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('ChatMessage','chat_messages','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Conversation','conversations','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('CumulativeResult','cumulative_results','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Curriculum','curriculums','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Department','departments','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('DeviceToken','device_tokens','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Discussion','discussions','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('DiscussionMessage','discussion_messages','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('EventRegistration','event_registrations','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('ExamRoom','exam_rooms','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('ExamSchedule','exam_schedules','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Examination','examinations','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Faculty','faculty','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Internship','internships','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('LibraryBook','library_books','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('LibraryTransaction','library_transactions','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Marks','marks','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Message','messages','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Notice','notices','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('NoticeRead','notice_reads','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Notification','notifications','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('PasswordResetToken','password_reset_tokens','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('PlacementApplication','placement_applications','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('PlacementDrive','placement_drives','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Program','programs','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Project','projects','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Scholarship','scholarships','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('ScholarshipApplication','scholarship_applications','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Semester','semesters','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('SemesterResult','semester_results','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Student','students','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('StudyMaterial','study_materials','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Subject','subjects','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('Syllabus','syllabi','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('TeachingAssignment','teaching_assignments','NEW_TABLE_JSON_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
INSERT OR REPLACE INTO legacy_model_registry(model_name,target_table,migration_mode,notes) VALUES ('User','users','EXISTING_TABLE_WITH_ARCHIVE','Original document preserved as JSON; normalize before production feature cutover.');
