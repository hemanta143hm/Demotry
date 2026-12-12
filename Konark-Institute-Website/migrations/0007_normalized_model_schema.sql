-- KIST Digital College Portal: normalized D1 representation of legacy Mongoose models.
-- Generated from server/models source. Event.js is an alias of CampusEvent.js and is not a separate collection.
-- Mongo ObjectId references are represented as TEXT IDs. Application-level ID mapping is required during import.
-- JSON is used only for genuinely nested/array schema properties, not as a whole-record fallback.
-- Cloudflare D1 enforces declared foreign keys by default; no connection-level toggle is needed.

CREATE TABLE IF NOT EXISTS d1_academic_year (
  id TEXT PRIMARY KEY NOT NULL,
  academic_year_id TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  is_current INTEGER DEFAULT 0,
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_academic_year_academic_year_id ON d1_academic_year(academic_year_id) WHERE academic_year_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_academic_year_name ON d1_academic_year(name) WHERE name IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_academic_year_status ON d1_academic_year(status);
CREATE INDEX IF NOT EXISTS ix_d1_academic_year_is_current ON d1_academic_year(is_current);

CREATE TABLE IF NOT EXISTS d1_admission_application (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  date_of_birth TEXT DEFAULT '',
  gender TEXT DEFAULT '' CHECK (gender IS NULL OR gender IN ('Male', 'Female', 'Other', '')),
  program TEXT NOT NULL,
  branch TEXT NOT NULL,
  tenth_percentage REAL,
  twelfth_percentage REAL,
  entrance_exam TEXT DEFAULT 'None',
  entrance_score TEXT DEFAULT '',
  guardian_name TEXT DEFAULT '',
  guardian_phone TEXT DEFAULT '',
  address TEXT DEFAULT '' CHECK (address IS NULL OR json_valid(address)),
  status TEXT DEFAULT 'SUBMITTED',
  admin_notes TEXT DEFAULT '',
  reviewed_by TEXT,
  reviewed_at TEXT,
  ip_address TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_admission_application_application_id ON d1_admission_application(application_id) WHERE application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_email ON d1_admission_application(email);
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_program ON d1_admission_application(program);
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_branch ON d1_admission_application(branch);
CREATE INDEX IF NOT EXISTS ix_d1_admission_application_status ON d1_admission_application(status);

CREATE TABLE IF NOT EXISTS d1_assignment (
  id TEXT PRIMARY KEY NOT NULL,
  assignment_id TEXT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  instructions TEXT DEFAULT '',
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  teaching_assignment_id TEXT,
  section TEXT NOT NULL,
  assignment_type TEXT DEFAULT 'HOMEWORK',
  start_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  maximum_marks REAL NOT NULL DEFAULT 100,
  allowed_file_types TEXT CHECK (allowed_file_types IS NULL OR json_valid(allowed_file_types)),
  max_file_size REAL DEFAULT 25,
  submission_allowed INTEGER DEFAULT 1,
  late_submission_allowed INTEGER DEFAULT 0,
  status TEXT DEFAULT 'DRAFT',
  created_by TEXT,
  updated_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (teaching_assignment_id) REFERENCES d1_teaching_assignment(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (updated_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_assignment_id ON d1_assignment(assignment_id) WHERE assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_assignment_program_id ON d1_assignment(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_department_id ON d1_assignment(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_branch_id ON d1_assignment(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_academic_year_id ON d1_assignment(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_semester_id ON d1_assignment(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_subject_id ON d1_assignment(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_faculty_id ON d1_assignment(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_teaching_assignment_id ON d1_assignment(teaching_assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_section ON d1_assignment(section);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_due_date ON d1_assignment(due_date);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_status ON d1_assignment(status);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_program_id ON d1_assignment(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_department_id ON d1_assignment(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_branch_id ON d1_assignment(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_academic_year_id ON d1_assignment(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_semester_id ON d1_assignment(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_subject_id ON d1_assignment(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_faculty_id ON d1_assignment(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_teaching_assignment_id ON d1_assignment(teaching_assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_created_by ON d1_assignment(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_updated_by ON d1_assignment(updated_by);

CREATE TABLE IF NOT EXISTS d1_assignment_submission (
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
  storage_provider TEXT DEFAULT 'REMOTE_TERMUX_STORAGE' CHECK (storage_provider IS NULL OR storage_provider IN ('firebase', 'local', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux')),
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
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_submission_submission_id ON d1_assignment_submission(submission_id) WHERE submission_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_assignment_id ON d1_assignment_submission(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_student_id ON d1_assignment_submission(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_user_id ON d1_assignment_submission(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_subject_id ON d1_assignment_submission(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_faculty_id ON d1_assignment_submission(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_status ON d1_assignment_submission(status);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_assignment_id ON d1_assignment_submission(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_student_id ON d1_assignment_submission(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_user_id ON d1_assignment_submission(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_subject_id ON d1_assignment_submission(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_faculty_id ON d1_assignment_submission(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_evaluated_by ON d1_assignment_submission(evaluated_by);

CREATE TABLE IF NOT EXISTS d1_attendance (
  id TEXT PRIMARY KEY NOT NULL,
  attendance_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  user_id TEXT DEFAULT '',
  faculty_id TEXT NOT NULL,
  assignment_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  section TEXT NOT NULL,
  attendance_date TEXT NOT NULL,
  status TEXT DEFAULT 'PRESENT',
  remarks TEXT DEFAULT '',
  session_status TEXT DEFAULT 'OPEN',
  is_locked INTEGER DEFAULT 0,
  marked_at TEXT,
  marked_by TEXT DEFAULT 'FACULTY',
  updated_by TEXT DEFAULT '',
  correction_reason TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (assignment_id) REFERENCES d1_teaching_assignment(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_attendance_attendance_id ON d1_attendance(attendance_id) WHERE attendance_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_attendance_student_id ON d1_attendance(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_user_id ON d1_attendance(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_faculty_id ON d1_attendance(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_assignment_id ON d1_attendance(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_program_id ON d1_attendance(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_department_id ON d1_attendance(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_branch_id ON d1_attendance(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_academic_year_id ON d1_attendance(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_semester_id ON d1_attendance(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_subject_id ON d1_attendance(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_section ON d1_attendance(section);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_attendance_date ON d1_attendance(attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_status ON d1_attendance(status);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_session_status ON d1_attendance(session_status);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_is_locked ON d1_attendance(is_locked);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_student_id ON d1_attendance(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_faculty_id ON d1_attendance(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_assignment_id ON d1_attendance(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_program_id ON d1_attendance(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_department_id ON d1_attendance(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_branch_id ON d1_attendance(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_academic_year_id ON d1_attendance(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_semester_id ON d1_attendance(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_subject_id ON d1_attendance(subject_id);

CREATE TABLE IF NOT EXISTS d1_audit_log (
  id TEXT PRIMARY KEY NOT NULL,
  log_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  actor_role TEXT DEFAULT 'OWNER',
  actor_name TEXT DEFAULT 'System',
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT DEFAULT '',
  entity_id TEXT DEFAULT '',
  description TEXT NOT NULL,
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  metadata TEXT CHECK (metadata IS NULL OR json_valid(metadata)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_audit_log_log_id ON d1_audit_log(log_id) WHERE log_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_actor_user_id ON d1_audit_log(actor_user_id);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_actor_role ON d1_audit_log(actor_role);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_action ON d1_audit_log(action);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_module ON d1_audit_log(module);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_entity_id ON d1_audit_log(entity_id);

CREATE TABLE IF NOT EXISTS d1_backlog (
  id TEXT PRIMARY KEY NOT NULL,
  backlog_id TEXT,
  student_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  examination_id TEXT NOT NULL,
  reason TEXT DEFAULT 'Failed to satisfy minimum passing marks / grade',
  status TEXT,
  attempts REAL DEFAULT 1,
  latest_attempt REAL DEFAULT 1,
  cleared_at TEXT,
  cleared_in_examination_id TEXT,
  attempt_history TEXT CHECK (attempt_history IS NULL OR json_valid(attempt_history)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (examination_id) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (cleared_in_examination_id) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (attempt_history) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_backlog_backlog_id ON d1_backlog(backlog_id) WHERE backlog_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_backlog_student_id ON d1_backlog(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_program_id ON d1_backlog(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_branch_id ON d1_backlog(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_academic_year_id ON d1_backlog(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_semester_id ON d1_backlog(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_subject_id ON d1_backlog(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_examination_id ON d1_backlog(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_status ON d1_backlog(status);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_student_id ON d1_backlog(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_program_id ON d1_backlog(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_branch_id ON d1_backlog(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_academic_year_id ON d1_backlog(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_semester_id ON d1_backlog(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_subject_id ON d1_backlog(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_examination_id ON d1_backlog(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_cleared_in_examination_id ON d1_backlog(cleared_in_examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_attempt_history ON d1_backlog(attempt_history);

CREATE TABLE IF NOT EXISTS d1_branch (
  id TEXT PRIMARY KEY NOT NULL,
  branch_id TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  code TEXT NOT NULL,
  program_id TEXT NOT NULL,
  department_id TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'SYSTEM',
  updated_by TEXT DEFAULT 'SYSTEM',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_branch_branch_id ON d1_branch(branch_id) WHERE branch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_branch_code ON d1_branch(code);
CREATE INDEX IF NOT EXISTS ix_d1_branch_program_id ON d1_branch(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_branch_department_id ON d1_branch(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_branch_status ON d1_branch(status);
CREATE INDEX IF NOT EXISTS ix_d1_branch_program_id ON d1_branch(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_branch_department_id ON d1_branch(department_id);

CREATE TABLE IF NOT EXISTS d1_brand_setting (
  id TEXT PRIMARY KEY NOT NULL,
  setting_key TEXT DEFAULT 'kist_branding',
  logo TEXT DEFAULT 'kist-logo.png' CHECK (logo IS NULL OR json_valid(logo)) CHECK (logo IS NULL OR logo IN ('firebase', 'local', 'mongodb', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux')),
  campus TEXT DEFAULT 'kist-campus.jpg' CHECK (campus IS NULL OR json_valid(campus)) CHECK (campus IS NULL OR campus IN ('firebase', 'local', 'mongodb', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux')),
  version REAL DEFAULT 1,
  updated_by TEXT DEFAULT 'SYSTEM_DEFAULT',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_brand_setting_setting_key ON d1_brand_setting(setting_key) WHERE setting_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS d1_campus_event (
  id TEXT PRIMARY KEY NOT NULL,
  event_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  category TEXT DEFAULT 'TECHNICAL',
  organizer TEXT DEFAULT 'KIST College',
  venue TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  registration_deadline TEXT NOT NULL,
  capacity REAL DEFAULT 100,
  registered_count REAL DEFAULT 0,
  image TEXT DEFAULT '',
  status TEXT DEFAULT 'UPCOMING',
  created_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_campus_event_event_id ON d1_campus_event(event_id) WHERE event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_title ON d1_campus_event(title);
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_category ON d1_campus_event(category);
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_start_date ON d1_campus_event(start_date);
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_registration_deadline ON d1_campus_event(registration_deadline);
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_status ON d1_campus_event(status);

CREATE TABLE IF NOT EXISTS d1_chat_message (
  id TEXT PRIMARY KEY NOT NULL,
  message_id TEXT NOT NULL,
  sender_user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IS NULL OR sender_role IN ('STUDENT', 'TEACHER', 'FACULTY', 'OWNER')),
  sender_department TEXT DEFAULT '',
  sender_avatar TEXT DEFAULT '',
  room_id TEXT DEFAULT 'campus-general',
  message TEXT NOT NULL,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'DELETED_BY_USER', 'MODERATED_BY_OWNER')),
  deleted_at TEXT,
  deleted_by TEXT,
  deleted_by_role TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_chat_message_message_id ON d1_chat_message(message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_chat_message_sender_user_id ON d1_chat_message(sender_user_id);
CREATE INDEX IF NOT EXISTS ix_d1_chat_message_sender_role ON d1_chat_message(sender_role);
CREATE INDEX IF NOT EXISTS ix_d1_chat_message_room_id ON d1_chat_message(room_id);
CREATE INDEX IF NOT EXISTS ix_d1_chat_message_status ON d1_chat_message(status);

CREATE TABLE IF NOT EXISTS d1_conversation (
  id TEXT PRIMARY KEY NOT NULL,
  conversation_id TEXT NOT NULL,
  participant_ids TEXT,
  student_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  program_id TEXT,
  branch_id TEXT,
  semester_id TEXT,
  last_message_id TEXT,
  last_message_at TEXT,
  status TEXT DEFAULT 'ACTIVE',
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (participant_ids) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (last_message_id) REFERENCES d1_message(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_conversation_conversation_id ON d1_conversation(conversation_id) WHERE conversation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_conversation_student_id ON d1_conversation(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_faculty_id ON d1_conversation(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_subject_id ON d1_conversation(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_program_id ON d1_conversation(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_branch_id ON d1_conversation(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_semester_id ON d1_conversation(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_last_message_at ON d1_conversation(last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_status ON d1_conversation(status);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_participant_ids ON d1_conversation(participant_ids);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_student_id ON d1_conversation(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_faculty_id ON d1_conversation(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_subject_id ON d1_conversation(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_program_id ON d1_conversation(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_branch_id ON d1_conversation(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_semester_id ON d1_conversation(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_last_message_id ON d1_conversation(last_message_id);

CREATE TABLE IF NOT EXISTS d1_cumulative_result (
  id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  completed_semesters TEXT,
  total_credits REAL NOT NULL DEFAULT 0,
  earned_credits REAL NOT NULL DEFAULT 0,
  cgpa REAL NOT NULL DEFAULT 0.0,
  overall_status TEXT DEFAULT 'ACTIVE' CHECK (overall_status IS NULL OR overall_status IN ('PASS', 'FAIL', 'ACTIVE', 'INCOMPLETE', 'WITHHELD')),
  active_backlog_count REAL DEFAULT 0,
  cleared_backlog_count REAL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (completed_semesters) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_cumulative_result_student_id ON d1_cumulative_result(student_id) WHERE student_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_program_id ON d1_cumulative_result(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_branch_id ON d1_cumulative_result(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_overall_status ON d1_cumulative_result(overall_status);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_student_id ON d1_cumulative_result(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_program_id ON d1_cumulative_result(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_branch_id ON d1_cumulative_result(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_completed_semesters ON d1_cumulative_result(completed_semesters);

CREATE TABLE IF NOT EXISTS d1_curriculum (
  id TEXT PRIMARY KEY NOT NULL,
  curriculum_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subjects TEXT,
  version REAL NOT NULL DEFAULT 1,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subjects) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_curriculum_curriculum_id ON d1_curriculum(curriculum_id) WHERE curriculum_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_program_id ON d1_curriculum(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_branch_id ON d1_curriculum(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_academic_year_id ON d1_curriculum(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_semester_id ON d1_curriculum(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_status ON d1_curriculum(status);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_program_id ON d1_curriculum(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_branch_id ON d1_curriculum(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_academic_year_id ON d1_curriculum(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_semester_id ON d1_curriculum(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_curriculum_subjects ON d1_curriculum(subjects);

CREATE TABLE IF NOT EXISTS d1_department (
  id TEXT PRIMARY KEY NOT NULL,
  department_id TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  description TEXT DEFAULT '',
  program_ids TEXT,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'SYSTEM',
  updated_by TEXT DEFAULT 'SYSTEM',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_ids) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_department_department_id ON d1_department(department_id) WHERE department_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_department_name ON d1_department(name) WHERE name IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_department_status ON d1_department(status);
CREATE INDEX IF NOT EXISTS ix_d1_department_program_ids ON d1_department(program_ids);

CREATE TABLE IF NOT EXISTS d1_device_token (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  token TEXT NOT NULL,
  platform TEXT DEFAULT 'ANDROID',
  device_name TEXT DEFAULT '',
  is_active INTEGER DEFAULT 1,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_d1_device_token_user_id ON d1_device_token(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_device_token_is_active ON d1_device_token(is_active);

CREATE TABLE IF NOT EXISTS d1_discussion (
  id TEXT PRIMARY KEY NOT NULL,
  discussion_id TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_by_role TEXT DEFAULT 'STUDENT',
  student_id TEXT NOT NULL,
  faculty_id TEXT,
  program_id TEXT,
  branch_id TEXT,
  academic_year_id TEXT,
  semester_id TEXT,
  section_id TEXT,
  section TEXT DEFAULT 'A',
  subject_id TEXT NOT NULL,
  status TEXT DEFAULT 'OPEN',
  priority TEXT DEFAULT 'NORMAL',
  last_message_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_discussion_discussion_id ON d1_discussion(discussion_id) WHERE discussion_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_discussion_created_by ON d1_discussion(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_created_by_role ON d1_discussion(created_by_role);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_student_id ON d1_discussion(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_faculty_id ON d1_discussion(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_program_id ON d1_discussion(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_branch_id ON d1_discussion(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_academic_year_id ON d1_discussion(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_semester_id ON d1_discussion(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_subject_id ON d1_discussion(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_status ON d1_discussion(status);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_priority ON d1_discussion(priority);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_last_message_at ON d1_discussion(last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_created_by ON d1_discussion(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_student_id ON d1_discussion(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_faculty_id ON d1_discussion(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_program_id ON d1_discussion(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_branch_id ON d1_discussion(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_academic_year_id ON d1_discussion(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_semester_id ON d1_discussion(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_subject_id ON d1_discussion(subject_id);

CREATE TABLE IF NOT EXISTS d1_discussion_message (
  id TEXT PRIMARY KEY NOT NULL,
  message_id TEXT,
  discussion_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  attachment_reference TEXT,
  is_edited INTEGER DEFAULT 0,
  edited_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (discussion_id) REFERENCES d1_discussion(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (sender_id) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_discussion_message_message_id ON d1_discussion_message(message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_discussion_id ON d1_discussion_message(discussion_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_sender_id ON d1_discussion_message(sender_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_sender_role ON d1_discussion_message(sender_role);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_discussion_id ON d1_discussion_message(discussion_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_sender_id ON d1_discussion_message(sender_id);

CREATE TABLE IF NOT EXISTS d1_event_registration (
  id TEXT PRIMARY KEY NOT NULL,
  registration_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  student_id TEXT,
  faculty_id TEXT,
  role TEXT DEFAULT 'STUDENT' CHECK (role IS NULL OR role IN ('STUDENT', 'TEACHER', 'OWNER')),
  status TEXT DEFAULT 'REGISTERED',
  registered_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_event_registration_registration_id ON d1_event_registration(registration_id) WHERE registration_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_event_id ON d1_event_registration(event_id);
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_user_id ON d1_event_registration(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_student_id ON d1_event_registration(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_faculty_id ON d1_event_registration(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_status ON d1_event_registration(status);

CREATE TABLE IF NOT EXISTS d1_exam_room (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT,
  room_name TEXT,
  room_number TEXT,
  building TEXT NOT NULL,
  floor TEXT DEFAULT 'Ground Floor',
  capacity REAL NOT NULL,
  room_type TEXT DEFAULT 'CLASSROOM' CHECK (room_type IS NULL OR room_type IN ('CLASSROOM', 'LAB', 'HALL', 'AUDITORIUM', 'OTHER')),
  facilities TEXT,
  is_active INTEGER DEFAULT 1,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_exam_room_room_id ON d1_exam_room(room_id) WHERE room_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_exam_room_room_type ON d1_exam_room(room_type);
CREATE INDEX IF NOT EXISTS ix_d1_exam_room_status ON d1_exam_room(status);

CREATE TABLE IF NOT EXISTS d1_exam_schedule (
  id TEXT PRIMARY KEY NOT NULL,
  schedule_id TEXT,
  examination TEXT,
  examination_id TEXT,
  program TEXT,
  program_id TEXT,
  department_id TEXT,
  branch TEXT,
  branch_id TEXT,
  academic_year TEXT,
  academic_year_id TEXT,
  semester TEXT,
  semester_id TEXT,
  subject TEXT,
  subject_id TEXT,
  section TEXT DEFAULT 'ALL',
  exam_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  reporting_time TEXT DEFAULT '',
  room TEXT,
  room_id TEXT,
  room_name TEXT DEFAULT 'Exam Hall',
  exam_mode TEXT DEFAULT 'OFFLINE' CHECK (exam_mode IS NULL OR exam_mode IN ('OFFLINE', 'ONLINE', 'HYBRID')),
  instructions TEXT DEFAULT '',
  status TEXT DEFAULT 'DRAFT' CHECK (status IS NULL OR status IN ('DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (examination) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (examination_id) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (program) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (subject) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (room) REFERENCES d1_exam_room(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (room_id) REFERENCES d1_exam_room(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_exam_schedule_schedule_id ON d1_exam_schedule(schedule_id) WHERE schedule_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_examination ON d1_exam_schedule(examination);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_examination_id ON d1_exam_schedule(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_program ON d1_exam_schedule(program);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_program_id ON d1_exam_schedule(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_department_id ON d1_exam_schedule(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_branch ON d1_exam_schedule(branch);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_branch_id ON d1_exam_schedule(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_academic_year ON d1_exam_schedule(academic_year);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_academic_year_id ON d1_exam_schedule(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_semester ON d1_exam_schedule(semester);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_semester_id ON d1_exam_schedule(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_subject ON d1_exam_schedule(subject);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_subject_id ON d1_exam_schedule(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_exam_date ON d1_exam_schedule(exam_date);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room ON d1_exam_schedule(room);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room_id ON d1_exam_schedule(room_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_status ON d1_exam_schedule(status);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_examination ON d1_exam_schedule(examination);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_examination_id ON d1_exam_schedule(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_program ON d1_exam_schedule(program);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_program_id ON d1_exam_schedule(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_department_id ON d1_exam_schedule(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_branch ON d1_exam_schedule(branch);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_branch_id ON d1_exam_schedule(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_academic_year ON d1_exam_schedule(academic_year);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_academic_year_id ON d1_exam_schedule(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_semester_id ON d1_exam_schedule(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_subject ON d1_exam_schedule(subject);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_subject_id ON d1_exam_schedule(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room ON d1_exam_schedule(room);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room_id ON d1_exam_schedule(room_id);

CREATE TABLE IF NOT EXISTS d1_examination (
  id TEXT PRIMARY KEY NOT NULL,
  examination_id TEXT,
  exam_id TEXT,
  name TEXT NOT NULL,
  exam_type TEXT NOT NULL CHECK (exam_type IS NULL OR exam_type IN ('MID_SEM', 'END_SEM', 'INTERNAL_1', 'INTERNAL_2', 'MID_SEMESTER', 'INTERNAL', 'PRACTICAL', 'SEMESTER_END', 'BACKLOG', 'SPECIAL', 'SPECIAL_BACKLOG', 'OTHER')),
  program TEXT NOT NULL,
  program_id TEXT,
  academic_year TEXT NOT NULL,
  academic_year_id TEXT,
  semester TEXT NOT NULL,
  semester_id TEXT,
  department_id TEXT,
  branch_id TEXT,
  branch TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'DRAFT' CHECK (status IS NULL OR status IN ('DRAFT', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_examination_examination_id ON d1_examination(examination_id) WHERE examination_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_examination_exam_type ON d1_examination(exam_type);
CREATE INDEX IF NOT EXISTS ix_d1_examination_program ON d1_examination(program);
CREATE INDEX IF NOT EXISTS ix_d1_examination_program_id ON d1_examination(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_academic_year ON d1_examination(academic_year);
CREATE INDEX IF NOT EXISTS ix_d1_examination_academic_year_id ON d1_examination(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_semester_id ON d1_examination(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_department_id ON d1_examination(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_branch_id ON d1_examination(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_branch ON d1_examination(branch);
CREATE INDEX IF NOT EXISTS ix_d1_examination_start_date ON d1_examination(start_date);
CREATE INDEX IF NOT EXISTS ix_d1_examination_end_date ON d1_examination(end_date);
CREATE INDEX IF NOT EXISTS ix_d1_examination_status ON d1_examination(status);
CREATE INDEX IF NOT EXISTS ix_d1_examination_program ON d1_examination(program);
CREATE INDEX IF NOT EXISTS ix_d1_examination_program_id ON d1_examination(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_academic_year ON d1_examination(academic_year);
CREATE INDEX IF NOT EXISTS ix_d1_examination_academic_year_id ON d1_examination(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_semester_id ON d1_examination(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_department_id ON d1_examination(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_branch_id ON d1_examination(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_examination_branch ON d1_examination(branch);

CREATE TABLE IF NOT EXISTS d1_faculty (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  employee_id TEXT DEFAULT '',
  name TEXT NOT NULL,
  profile_photo TEXT DEFAULT '',
  date_of_birth TEXT,
  gender TEXT DEFAULT 'MALE' CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE', 'OTHER')),
  blood_group TEXT DEFAULT '',
  nationality TEXT DEFAULT 'Indian',
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT DEFAULT '',
  address TEXT DEFAULT '' CHECK (address IS NULL OR json_valid(address)),
  city TEXT DEFAULT '',
  district TEXT DEFAULT '',
  state TEXT DEFAULT 'Odisha',
  pincode TEXT DEFAULT '',
  designation TEXT NOT NULL,
  department TEXT NOT NULL,
  branch TEXT DEFAULT '',
  program_id TEXT,
  department_id TEXT,
  branch_id TEXT,
  semester_id TEXT,
  qualification TEXT NOT NULL,
  specialization TEXT DEFAULT '',
  experience TEXT DEFAULT '',
  previous_institution TEXT DEFAULT '',
  joining_date TEXT,
  employment_type TEXT DEFAULT 'Full Time',
  faculty_type TEXT DEFAULT 'Teaching Faculty',
  teaching_programs TEXT CHECK (teaching_programs IS NULL OR json_valid(teaching_programs)),
  teaching_branches TEXT DEFAULT '[]' CHECK (teaching_branches IS NULL OR json_valid(teaching_branches)),
  academic_year TEXT DEFAULT '2026-2027',
  assigned_subjects TEXT DEFAULT '[]' CHECK (assigned_subjects IS NULL OR json_valid(assigned_subjects)),
  assigned_classes TEXT DEFAULT '[]' CHECK (assigned_classes IS NULL OR json_valid(assigned_classes)),
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'RETIRED', 'RESIGNED')),
  created_by TEXT DEFAULT 'ADMIN',
  updated_by TEXT DEFAULT 'ADMIN',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_faculty_user_id ON d1_faculty(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_faculty_faculty_id ON d1_faculty(faculty_id) WHERE faculty_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_faculty_email ON d1_faculty(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_faculty_employee_id ON d1_faculty(employee_id);
CREATE INDEX IF NOT EXISTS ix_d1_faculty_status ON d1_faculty(status);
CREATE INDEX IF NOT EXISTS ix_d1_faculty_program_id ON d1_faculty(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_faculty_department_id ON d1_faculty(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_faculty_branch_id ON d1_faculty(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_faculty_semester_id ON d1_faculty(semester_id);

CREATE TABLE IF NOT EXISTS d1_internship (
  id TEXT PRIMARY KEY NOT NULL,
  internship_id TEXT,
  student_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  company_website TEXT DEFAULT '',
  role TEXT NOT NULL,
  domain TEXT NOT NULL,
  location TEXT DEFAULT '',
  internship_type TEXT NOT NULL DEFAULT 'SUMMER',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  duration TEXT DEFAULT '',
  mentor_name TEXT DEFAULT '',
  mentor_faculty_id TEXT,
  description TEXT DEFAULT '',
  certificate_reference TEXT DEFAULT '',
  offer_letter_reference TEXT DEFAULT '',
  status TEXT DEFAULT 'PLANNED',
  verification_status TEXT DEFAULT 'PENDING',
  verification_remarks TEXT DEFAULT '',
  verified_by TEXT,
  verified_at TEXT,
  created_by TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (mentor_faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (verified_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_internship_internship_id ON d1_internship(internship_id) WHERE internship_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_internship_student_id ON d1_internship(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_user_id ON d1_internship(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_program_id ON d1_internship(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_branch_id ON d1_internship(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_academic_year_id ON d1_internship(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_semester_id ON d1_internship(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_company_name ON d1_internship(company_name);
CREATE INDEX IF NOT EXISTS ix_d1_internship_internship_type ON d1_internship(internship_type);
CREATE INDEX IF NOT EXISTS ix_d1_internship_start_date ON d1_internship(start_date);
CREATE INDEX IF NOT EXISTS ix_d1_internship_end_date ON d1_internship(end_date);
CREATE INDEX IF NOT EXISTS ix_d1_internship_mentor_faculty_id ON d1_internship(mentor_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_status ON d1_internship(status);
CREATE INDEX IF NOT EXISTS ix_d1_internship_verification_status ON d1_internship(verification_status);
CREATE INDEX IF NOT EXISTS ix_d1_internship_student_id ON d1_internship(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_program_id ON d1_internship(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_branch_id ON d1_internship(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_academic_year_id ON d1_internship(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_semester_id ON d1_internship(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_mentor_faculty_id ON d1_internship(mentor_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_verified_by ON d1_internship(verified_by);

CREATE TABLE IF NOT EXISTS d1_library_book (
  id TEXT PRIMARY KEY NOT NULL,
  book_id TEXT NOT NULL,
  isbn TEXT NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT DEFAULT '',
  edition TEXT DEFAULT '1st Edition',
  year REAL,
  category TEXT NOT NULL,
  language TEXT DEFAULT 'English',
  description TEXT DEFAULT '',
  cover_image TEXT DEFAULT '',
  total_copies REAL NOT NULL DEFAULT 1,
  available_copies REAL NOT NULL DEFAULT 1,
  shelf_location TEXT DEFAULT '',
  rack_number TEXT DEFAULT '',
  shelf_number TEXT DEFAULT '',
  location TEXT DEFAULT '',
  status TEXT DEFAULT 'AVAILABLE',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_library_book_book_id ON d1_library_book(book_id) WHERE book_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_library_book_isbn ON d1_library_book(isbn) WHERE isbn IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_library_book_title ON d1_library_book(title);
CREATE INDEX IF NOT EXISTS ix_d1_library_book_author ON d1_library_book(author);
CREATE INDEX IF NOT EXISTS ix_d1_library_book_category ON d1_library_book(category);
CREATE INDEX IF NOT EXISTS ix_d1_library_book_status ON d1_library_book(status);

CREATE TABLE IF NOT EXISTS d1_library_transaction (
  id TEXT PRIMARY KEY NOT NULL,
  transaction_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  student_id TEXT,
  faculty_id TEXT,
  issue_date TEXT,
  due_date TEXT NOT NULL,
  return_date TEXT,
  renewal_count REAL DEFAULT 0,
  fine_amount REAL DEFAULT 0,
  fine_paid INTEGER DEFAULT 0,
  status TEXT DEFAULT 'ISSUED',
  issued_by TEXT NOT NULL,
  returned_to TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_library_transaction_transaction_id ON d1_library_transaction(transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_book_id ON d1_library_transaction(book_id);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_user_id ON d1_library_transaction(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_student_id ON d1_library_transaction(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_faculty_id ON d1_library_transaction(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_issue_date ON d1_library_transaction(issue_date);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_due_date ON d1_library_transaction(due_date);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_status ON d1_library_transaction(status);

CREATE TABLE IF NOT EXISTS d1_marks (
  id TEXT PRIMARY KEY NOT NULL,
  marks_id TEXT,
  student_id TEXT NOT NULL,
  user_id TEXT,
  examination_id TEXT NOT NULL,
  exam_schedule_id TEXT,
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  faculty_id TEXT,
  assignment_id TEXT,
  section TEXT DEFAULT 'A',
  internal_marks REAL DEFAULT 0,
  practical_marks REAL DEFAULT 0,
  external_marks REAL DEFAULT 0,
  total_marks REAL NOT NULL,
  maximum_marks REAL NOT NULL DEFAULT 100,
  percentage REAL NOT NULL,
  grade TEXT NOT NULL,
  grade_point REAL NOT NULL,
  result_status TEXT,
  attempt REAL DEFAULT 1,
  remarks TEXT DEFAULT '',
  status TEXT,
  entered_by TEXT,
  verified_by TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (user_id) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (examination_id) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (exam_schedule_id) REFERENCES d1_exam_schedule(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (assignment_id) REFERENCES d1_teaching_assignment(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (entered_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (verified_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_marks_marks_id ON d1_marks(marks_id) WHERE marks_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_marks_student_id ON d1_marks(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_user_id ON d1_marks(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_examination_id ON d1_marks(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_exam_schedule_id ON d1_marks(exam_schedule_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_program_id ON d1_marks(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_department_id ON d1_marks(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_branch_id ON d1_marks(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_academic_year_id ON d1_marks(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_semester_id ON d1_marks(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_subject_id ON d1_marks(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_faculty_id ON d1_marks(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_assignment_id ON d1_marks(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_result_status ON d1_marks(result_status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_status ON d1_marks(status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_student_id ON d1_marks(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_user_id ON d1_marks(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_examination_id ON d1_marks(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_exam_schedule_id ON d1_marks(exam_schedule_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_program_id ON d1_marks(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_department_id ON d1_marks(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_branch_id ON d1_marks(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_academic_year_id ON d1_marks(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_semester_id ON d1_marks(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_subject_id ON d1_marks(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_faculty_id ON d1_marks(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_assignment_id ON d1_marks(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_entered_by ON d1_marks(entered_by);
CREATE INDEX IF NOT EXISTS ix_d1_marks_verified_by ON d1_marks(verified_by);

CREATE TABLE IF NOT EXISTS d1_message (
  id TEXT PRIMARY KEY NOT NULL,
  message_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IS NULL OR sender_role IN ('STUDENT', 'TEACHER', 'FACULTY')),
  message TEXT NOT NULL,
  attachment_reference TEXT,
  is_read INTEGER DEFAULT 0,
  read_at TEXT,
  is_edited INTEGER DEFAULT 0,
  edited_at TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (conversation_id) REFERENCES d1_conversation(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (sender_id) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_message_message_id ON d1_message(message_id) WHERE message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_message_conversation_id ON d1_message(conversation_id);
CREATE INDEX IF NOT EXISTS ix_d1_message_sender_id ON d1_message(sender_id);
CREATE INDEX IF NOT EXISTS ix_d1_message_is_read ON d1_message(is_read);
CREATE INDEX IF NOT EXISTS ix_d1_message_created_at ON d1_message(created_at);
CREATE INDEX IF NOT EXISTS ix_d1_message_conversation_id ON d1_message(conversation_id);
CREATE INDEX IF NOT EXISTS ix_d1_message_sender_id ON d1_message(sender_id);

CREATE TABLE IF NOT EXISTS d1_notice (
  id TEXT PRIMARY KEY NOT NULL,
  notice_id TEXT,
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  content TEXT NOT NULL,
  notice_type TEXT NOT NULL DEFAULT 'GENERAL',
  target_type TEXT NOT NULL DEFAULT 'ALL',
  target_program_id TEXT,
  target_branch_id TEXT,
  target_academic_year_id TEXT,
  target_semester_id TEXT,
  target_section TEXT DEFAULT '',
  target_student_id TEXT,
  target_faculty_id TEXT,
  attachment_reference TEXT DEFAULT '',
  storage_provider TEXT DEFAULT 'REMOTE_TERMUX_STORAGE' CHECK (storage_provider IS NULL OR storage_provider IN ('firebase', 'local', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux')),
  storage_path TEXT DEFAULT '',
  file_name TEXT DEFAULT '',
  file_url TEXT DEFAULT '',
  file_size REAL DEFAULT 0,
  mime_type TEXT DEFAULT '',
  published_by TEXT,
  created_by TEXT NOT NULL,
  updated_by TEXT,
  publish_at TEXT,
  expiry_at TEXT,
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (target_program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (target_branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (target_academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (target_semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (target_student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (target_faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (published_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (updated_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_notice_notice_id ON d1_notice(notice_id) WHERE notice_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_notice_notice_type ON d1_notice(notice_type);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_type ON d1_notice(target_type);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_program_id ON d1_notice(target_program_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_branch_id ON d1_notice(target_branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_academic_year_id ON d1_notice(target_academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_semester_id ON d1_notice(target_semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_section ON d1_notice(target_section);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_student_id ON d1_notice(target_student_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_faculty_id ON d1_notice(target_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_created_by ON d1_notice(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_notice_publish_at ON d1_notice(publish_at);
CREATE INDEX IF NOT EXISTS ix_d1_notice_expiry_at ON d1_notice(expiry_at);
CREATE INDEX IF NOT EXISTS ix_d1_notice_priority ON d1_notice(priority);
CREATE INDEX IF NOT EXISTS ix_d1_notice_status ON d1_notice(status);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_program_id ON d1_notice(target_program_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_branch_id ON d1_notice(target_branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_academic_year_id ON d1_notice(target_academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_semester_id ON d1_notice(target_semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_student_id ON d1_notice(target_student_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_faculty_id ON d1_notice(target_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_published_by ON d1_notice(published_by);
CREATE INDEX IF NOT EXISTS ix_d1_notice_created_by ON d1_notice(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_notice_updated_by ON d1_notice(updated_by);

CREATE TABLE IF NOT EXISTS d1_notice_read (
  id TEXT PRIMARY KEY NOT NULL,
  notice_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (notice_id) REFERENCES d1_notice(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_d1_notice_read_notice_id ON d1_notice_read(notice_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_read_user_id ON d1_notice_read(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_notice_read_notice_id ON d1_notice_read(notice_id);

CREATE TABLE IF NOT EXISTS d1_notification (
  id TEXT PRIMARY KEY NOT NULL,
  notification_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  notice_id TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT DEFAULT 'NOTICE',
  priority TEXT DEFAULT 'NORMAL',
  action_url TEXT DEFAULT '',
  is_read INTEGER DEFAULT 0,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (notice_id) REFERENCES d1_notice(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_notification_notification_id ON d1_notification(notification_id) WHERE notification_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_notification_user_id ON d1_notification(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_notification_notice_id ON d1_notification(notice_id);
CREATE INDEX IF NOT EXISTS ix_d1_notification_notification_type ON d1_notification(notification_type);
CREATE INDEX IF NOT EXISTS ix_d1_notification_priority ON d1_notification(priority);
CREATE INDEX IF NOT EXISTS ix_d1_notification_is_read ON d1_notification(is_read);
CREATE INDEX IF NOT EXISTS ix_d1_notification_notice_id ON d1_notification(notice_id);

CREATE TABLE IF NOT EXISTS d1_password_reset_token (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IS NULL OR role IN ('STUDENT', 'TEACHER')),
  token_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_d1_password_reset_token_user_id ON d1_password_reset_token(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_password_reset_token_email ON d1_password_reset_token(email);
CREATE INDEX IF NOT EXISTS ix_d1_password_reset_token_role ON d1_password_reset_token(role);
CREATE INDEX IF NOT EXISTS ix_d1_password_reset_token_token_hash ON d1_password_reset_token(token_hash);
CREATE INDEX IF NOT EXISTS ix_d1_password_reset_token_used ON d1_password_reset_token(used);

CREATE TABLE IF NOT EXISTS d1_placement_application (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL,
  drive_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT DEFAULT 'APPLIED',
  resume_url TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  applied_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_placement_application_application_id ON d1_placement_application(application_id) WHERE application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_placement_application_drive_id ON d1_placement_application(drive_id);
CREATE INDEX IF NOT EXISTS ix_d1_placement_application_student_id ON d1_placement_application(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_placement_application_user_id ON d1_placement_application(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_placement_application_status ON d1_placement_application(status);

CREATE TABLE IF NOT EXISTS d1_placement_drive (
  id TEXT PRIMARY KEY NOT NULL,
  drive_id TEXT NOT NULL,
  company TEXT NOT NULL,
  job_title TEXT NOT NULL,
  description TEXT DEFAULT '',
  eligibility TEXT DEFAULT '',
  branch TEXT DEFAULT 'ALL',
  program TEXT DEFAULT 'ALL',
  minimum_cgpa REAL DEFAULT 0,
  backlog_rule TEXT DEFAULT 'ANY' CHECK (backlog_rule IS NULL OR backlog_rule IN ('NO_BACKLOGS', 'MAX_1_ACTIVE', 'ANY')),
  salary_package TEXT DEFAULT 'Not Disclosed',
  location TEXT DEFAULT 'Bhubaneswar, Odisha',
  application_deadline TEXT NOT NULL,
  drive_date TEXT NOT NULL,
  status TEXT DEFAULT 'ACTIVE',
  created_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_placement_drive_drive_id ON d1_placement_drive(drive_id) WHERE drive_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_company ON d1_placement_drive(company);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_job_title ON d1_placement_drive(job_title);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_branch ON d1_placement_drive(branch);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_program ON d1_placement_drive(program);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_application_deadline ON d1_placement_drive(application_deadline);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_drive_date ON d1_placement_drive(drive_date);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_status ON d1_placement_drive(status);

CREATE TABLE IF NOT EXISTS d1_program (
  id TEXT PRIMARY KEY NOT NULL,
  program_id TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'UNDERGRADUATE' CHECK (level IS NULL OR level IN ('UNDERGRADUATE', 'POSTGRADUATE', 'DIPLOMA', 'INTEGRATED', 'OTHER')),
  duration_years REAL NOT NULL DEFAULT 4,
  total_semesters REAL NOT NULL DEFAULT 8,
  university TEXT DEFAULT 'Biju Patnaik University of Technology (BPUT)',
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'SYSTEM',
  updated_by TEXT DEFAULT 'SYSTEM',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_program_program_id ON d1_program(program_id) WHERE program_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_program_name ON d1_program(name) WHERE name IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_program_short_name ON d1_program(short_name) WHERE short_name IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_program_status ON d1_program(status);

CREATE TABLE IF NOT EXISTS d1_project (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT,
  student_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  project_type TEXT NOT NULL DEFAULT 'MINI_PROJECT',
  technology_stack TEXT DEFAULT '[]' CHECK (technology_stack IS NULL OR json_valid(technology_stack)),
  github_url TEXT DEFAULT '',
  live_url TEXT DEFAULT '',
  documentation_reference TEXT DEFAULT '',
  mentor_faculty_id TEXT,
  status TEXT DEFAULT 'PLANNED',
  start_date TEXT,
  end_date TEXT,
  mentor_feedback TEXT DEFAULT '',
  review_status TEXT DEFAULT 'PENDING',
  reviewed_by TEXT,
  reviewed_at TEXT,
  review_remarks TEXT DEFAULT '',
  created_by TEXT DEFAULT '',
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (mentor_faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_project_project_id ON d1_project(project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_project_student_id ON d1_project(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_user_id ON d1_project(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_program_id ON d1_project(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_branch_id ON d1_project(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_academic_year_id ON d1_project(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_semester_id ON d1_project(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_project_type ON d1_project(project_type);
CREATE INDEX IF NOT EXISTS ix_d1_project_mentor_faculty_id ON d1_project(mentor_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_status ON d1_project(status);
CREATE INDEX IF NOT EXISTS ix_d1_project_review_status ON d1_project(review_status);
CREATE INDEX IF NOT EXISTS ix_d1_project_student_id ON d1_project(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_program_id ON d1_project(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_branch_id ON d1_project(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_academic_year_id ON d1_project(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_semester_id ON d1_project(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_mentor_faculty_id ON d1_project(mentor_faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_reviewed_by ON d1_project(reviewed_by);

CREATE TABLE IF NOT EXISTS d1_scholarship (
  id TEXT PRIMARY KEY NOT NULL,
  scholarship_id TEXT NOT NULL,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  description TEXT DEFAULT '',
  eligibility TEXT DEFAULT '',
  category TEXT DEFAULT 'MERIT',
  amount REAL NOT NULL,
  deadline TEXT NOT NULL,
  required_documents TEXT CHECK (required_documents IS NULL OR json_valid(required_documents)),
  status TEXT DEFAULT 'ACTIVE',
  created_by TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_scholarship_scholarship_id ON d1_scholarship(scholarship_id) WHERE scholarship_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_name ON d1_scholarship(name);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_provider ON d1_scholarship(provider);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_category ON d1_scholarship(category);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_deadline ON d1_scholarship(deadline);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_status ON d1_scholarship(status);

CREATE TABLE IF NOT EXISTS d1_scholarship_application (
  id TEXT PRIMARY KEY NOT NULL,
  application_id TEXT NOT NULL,
  scholarship_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  documents TEXT DEFAULT '[]' CHECK (documents IS NULL OR json_valid(documents)),
  status TEXT DEFAULT 'SUBMITTED',
  remarks TEXT DEFAULT '',
  reviewed_by TEXT,
  submitted_at TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_scholarship_application_application_id ON d1_scholarship_application(application_id) WHERE application_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_application_scholarship_id ON d1_scholarship_application(scholarship_id);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_application_student_id ON d1_scholarship_application(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_application_user_id ON d1_scholarship_application(user_id);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_application_status ON d1_scholarship_application(status);

CREATE TABLE IF NOT EXISTS d1_semester (
  id TEXT PRIMARY KEY NOT NULL,
  semester_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT,
  academic_year_id TEXT NOT NULL,
  semester_number REAL NOT NULL,
  semester_name TEXT NOT NULL,
  year_number REAL NOT NULL,
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_semester_semester_id ON d1_semester(semester_id) WHERE semester_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_semester_program_id ON d1_semester(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_branch_id ON d1_semester(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_academic_year_id ON d1_semester(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_semester_number ON d1_semester(semester_number);
CREATE INDEX IF NOT EXISTS ix_d1_semester_year_number ON d1_semester(year_number);
CREATE INDEX IF NOT EXISTS ix_d1_semester_status ON d1_semester(status);
CREATE INDEX IF NOT EXISTS ix_d1_semester_program_id ON d1_semester(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_branch_id ON d1_semester(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_academic_year_id ON d1_semester(academic_year_id);

CREATE TABLE IF NOT EXISTS d1_semester_result (
  id TEXT PRIMARY KEY NOT NULL,
  result_id TEXT,
  student_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  examination_id TEXT,
  total_credits REAL NOT NULL DEFAULT 0,
  earned_credits REAL NOT NULL DEFAULT 0,
  total_marks REAL NOT NULL DEFAULT 0,
  maximum_marks REAL NOT NULL DEFAULT 0,
  percentage REAL DEFAULT 0,
  sgpa REAL NOT NULL DEFAULT 0.0,
  result_status TEXT,
  backlog_count REAL DEFAULT 0,
  subject_results TEXT,
  publication_status TEXT,
  published_at TEXT,
  generated_at TEXT,
  verified_by TEXT,
  remarks TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES d1_student(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (examination_id) REFERENCES d1_examination(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (subject_results) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (verified_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_semester_result_result_id ON d1_semester_result(result_id) WHERE result_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_student_id ON d1_semester_result(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_program_id ON d1_semester_result(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_branch_id ON d1_semester_result(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_academic_year_id ON d1_semester_result(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_semester_id ON d1_semester_result(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_examination_id ON d1_semester_result(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_result_status ON d1_semester_result(result_status);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_publication_status ON d1_semester_result(publication_status);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_student_id ON d1_semester_result(student_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_program_id ON d1_semester_result(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_branch_id ON d1_semester_result(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_academic_year_id ON d1_semester_result(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_semester_id ON d1_semester_result(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_examination_id ON d1_semester_result(examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_subject_results ON d1_semester_result(subject_results);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_verified_by ON d1_semester_result(verified_by);

CREATE TABLE IF NOT EXISTS d1_student (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  admission_number TEXT DEFAULT '',
  university_registration_number TEXT DEFAULT '',
  roll_number TEXT DEFAULT '',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  alternate_phone TEXT DEFAULT '',
  profile_photo TEXT DEFAULT '',
  date_of_birth TEXT,
  gender TEXT DEFAULT 'MALE' CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE', 'OTHER')),
  blood_group TEXT DEFAULT '',
  nationality TEXT DEFAULT 'Indian',
  category TEXT DEFAULT 'GEN' CHECK (category IS NULL OR category IN ('GEN', 'OBC', 'SC', 'ST', 'EWS', 'OTHER')),
  address TEXT DEFAULT '' CHECK (address IS NULL OR json_valid(address)),
  city TEXT DEFAULT '',
  district TEXT DEFAULT '',
  state TEXT DEFAULT 'Odisha',
  pincode TEXT DEFAULT '',
  father_name TEXT DEFAULT '',
  mother_name TEXT DEFAULT '',
  guardian_name TEXT DEFAULT '',
  guardian_phone TEXT DEFAULT '',
  guardian_email TEXT DEFAULT '',
  guardian_occupation TEXT DEFAULT '',
  program TEXT NOT NULL DEFAULT 'B.Tech',
  branch TEXT NOT NULL,
  department TEXT DEFAULT '',
  program_id TEXT,
  department_id TEXT,
  branch_id TEXT,
  academic_year_id TEXT,
  semester_id TEXT,
  university TEXT DEFAULT 'Biju Patnaik University of Technology (BPUT)',
  admission_year REAL NOT NULL,
  batch TEXT NOT NULL,
  admission_date TEXT,
  current_year REAL DEFAULT 1,
  current_semester REAL NOT NULL DEFAULT 1,
  section TEXT DEFAULT 'A',
  student_status TEXT DEFAULT 'ACTIVE' CHECK (student_status IS NULL OR student_status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED')),
  documents TEXT DEFAULT '' CHECK (documents IS NULL OR json_valid(documents)),
  photo TEXT DEFAULT '',
  identity_document TEXT DEFAULT '',
  admission_document TEXT DEFAULT '',
  other_document TEXT DEFAULT '',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED')),
  created_by TEXT DEFAULT 'SYSTEM',
  updated_by TEXT DEFAULT 'SYSTEM',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_student_user_id ON d1_student(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_student_student_id ON d1_student(student_id) WHERE student_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_student_email ON d1_student(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_student_student_status ON d1_student(student_status);
CREATE INDEX IF NOT EXISTS ix_d1_student_status ON d1_student(status);
CREATE INDEX IF NOT EXISTS ix_d1_student_program_id ON d1_student(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_student_department_id ON d1_student(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_student_branch_id ON d1_student(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_student_academic_year_id ON d1_student(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_student_semester_id ON d1_student(semester_id);

CREATE TABLE IF NOT EXISTS d1_study_material (
  id TEXT PRIMARY KEY NOT NULL,
  material_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  material_type TEXT NOT NULL DEFAULT 'PDF',
  file_name TEXT DEFAULT '',
  file_url TEXT DEFAULT '',
  storage_reference TEXT DEFAULT '',
  storage_provider TEXT DEFAULT 'REMOTE_TERMUX_STORAGE' CHECK (storage_provider IS NULL OR storage_provider IN ('firebase', 'local', 'external', 'LOCAL_TERMUX_STORAGE', 'REMOTE_TERMUX_STORAGE', 'termux')),
  storage_path TEXT DEFAULT '',
  file_size REAL DEFAULT 0,
  mime_type TEXT DEFAULT '',
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  assignment_id TEXT,
  unit_id TEXT DEFAULT '',
  visibility TEXT DEFAULT 'PUBLISHED',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  uploaded_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (assignment_id) REFERENCES d1_teaching_assignment(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (uploaded_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_study_material_material_id ON d1_study_material(material_id) WHERE material_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_study_material_material_type ON d1_study_material(material_type);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_program_id ON d1_study_material(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_department_id ON d1_study_material(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_branch_id ON d1_study_material(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_academic_year_id ON d1_study_material(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_semester_id ON d1_study_material(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_subject_id ON d1_study_material(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_faculty_id ON d1_study_material(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_assignment_id ON d1_study_material(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_visibility ON d1_study_material(visibility);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_status ON d1_study_material(status);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_program_id ON d1_study_material(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_department_id ON d1_study_material(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_branch_id ON d1_study_material(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_academic_year_id ON d1_study_material(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_semester_id ON d1_study_material(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_subject_id ON d1_study_material(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_faculty_id ON d1_study_material(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_assignment_id ON d1_study_material(assignment_id);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_uploaded_by ON d1_study_material(uploaded_by);

CREATE TABLE IF NOT EXISTS d1_subject (
  id TEXT PRIMARY KEY NOT NULL,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  short_name TEXT DEFAULT '',
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  semester_id TEXT,
  academic_year_id TEXT,
  subject_type TEXT NOT NULL DEFAULT 'THEORY' CHECK (subject_type IS NULL OR subject_type IN ('THEORY', 'PRACTICAL', 'LAB', 'PROJECT', 'SEMINAR', 'ELECTIVE', 'OPEN_ELECTIVE', 'OTHER')),
  credits REAL NOT NULL DEFAULT 3,
  lecture_hours REAL DEFAULT 3,
  tutorial_hours REAL DEFAULT 0,
  practical_hours REAL DEFAULT 0,
  total_hours REAL DEFAULT 3,
  description TEXT DEFAULT '',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_subject_subject_id ON d1_subject(subject_id) WHERE subject_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_subject_subject_code ON d1_subject(subject_code);
CREATE INDEX IF NOT EXISTS ix_d1_subject_subject_name ON d1_subject(subject_name);
CREATE INDEX IF NOT EXISTS ix_d1_subject_program_id ON d1_subject(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_department_id ON d1_subject(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_branch_id ON d1_subject(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_semester_id ON d1_subject(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_academic_year_id ON d1_subject(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_subject_type ON d1_subject(subject_type);
CREATE INDEX IF NOT EXISTS ix_d1_subject_status ON d1_subject(status);
CREATE INDEX IF NOT EXISTS ix_d1_subject_program_id ON d1_subject(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_department_id ON d1_subject(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_branch_id ON d1_subject(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_semester_id ON d1_subject(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_subject_academic_year_id ON d1_subject(academic_year_id);

CREATE TABLE IF NOT EXISTS d1_syllabus (
  id TEXT PRIMARY KEY NOT NULL,
  syllabus_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  units TEXT DEFAULT '[]' CHECK (units IS NULL OR json_valid(units)),
  reference_books TEXT DEFAULT '[]' CHECK (reference_books IS NULL OR json_valid(reference_books)),
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE', 'ARCHIVED')),
  version REAL NOT NULL DEFAULT 1,
  created_by TEXT,
  updated_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (created_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (updated_by) REFERENCES d1_user(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_syllabus_syllabus_id ON d1_syllabus(syllabus_id) WHERE syllabus_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_program_id ON d1_syllabus(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_department_id ON d1_syllabus(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_branch_id ON d1_syllabus(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_academic_year_id ON d1_syllabus(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_semester_id ON d1_syllabus(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_subject_id ON d1_syllabus(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_status ON d1_syllabus(status);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_program_id ON d1_syllabus(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_department_id ON d1_syllabus(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_branch_id ON d1_syllabus(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_academic_year_id ON d1_syllabus(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_semester_id ON d1_syllabus(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_subject_id ON d1_syllabus(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_created_by ON d1_syllabus(created_by);
CREATE INDEX IF NOT EXISTS ix_d1_syllabus_updated_by ON d1_syllabus(updated_by);

CREATE TABLE IF NOT EXISTS d1_teaching_assignment (
  id TEXT PRIMARY KEY NOT NULL,
  assignment_id TEXT NOT NULL,
  faculty_id TEXT NOT NULL,
  program_id TEXT NOT NULL,
  department_id TEXT,
  branch_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  curriculum_id TEXT,
  section TEXT NOT NULL DEFAULT 'A',
  batch TEXT DEFAULT '',
  component TEXT NOT NULL DEFAULT 'THEORY' CHECK (component IS NULL OR component IN ('THEORY', 'LAB', 'PRACTICAL', 'TUTORIAL', 'PROJECT', 'SEMINAR')),
  academic_year TEXT DEFAULT '2026-2027',
  assigned_date TEXT,
  notes TEXT DEFAULT '',
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE', 'COMPLETED')),
  created_by TEXT DEFAULT 'OWNER',
  updated_by TEXT DEFAULT 'OWNER',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (faculty_id) REFERENCES d1_faculty(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (program_id) REFERENCES d1_program(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (department_id) REFERENCES d1_department(id) ON UPDATE CASCADE ON DELETE SET NULL,
  FOREIGN KEY (branch_id) REFERENCES d1_branch(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (academic_year_id) REFERENCES d1_academic_year(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (semester_id) REFERENCES d1_semester(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (subject_id) REFERENCES d1_subject(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (curriculum_id) REFERENCES d1_curriculum(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_teaching_assignment_assignment_id ON d1_teaching_assignment(assignment_id) WHERE assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_faculty_id ON d1_teaching_assignment(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_program_id ON d1_teaching_assignment(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_department_id ON d1_teaching_assignment(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_branch_id ON d1_teaching_assignment(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_academic_year_id ON d1_teaching_assignment(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_semester_id ON d1_teaching_assignment(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_subject_id ON d1_teaching_assignment(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_status ON d1_teaching_assignment(status);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_faculty_id ON d1_teaching_assignment(faculty_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_program_id ON d1_teaching_assignment(program_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_department_id ON d1_teaching_assignment(department_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_branch_id ON d1_teaching_assignment(branch_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_academic_year_id ON d1_teaching_assignment(academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_semester_id ON d1_teaching_assignment(semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_subject_id ON d1_teaching_assignment(subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_curriculum_id ON d1_teaching_assignment(curriculum_id);

CREATE TABLE IF NOT EXISTS d1_user (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IS NULL OR role IN ('STUDENT', 'TEACHER', 'OWNER')),
  status TEXT DEFAULT 'ACTIVE' CHECK (status IS NULL OR status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'GRADUATED', 'TRANSFERRED', 'RETIRED', 'RESIGNED')),
  profile_photo TEXT DEFAULT '',
  last_login TEXT,
  password_changed_at TEXT,
  must_change_password INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_user_user_id ON d1_user(user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_user_email ON d1_user(email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_user_role ON d1_user(role);
CREATE INDEX IF NOT EXISTS ix_d1_user_status ON d1_user(status);

CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_faculty_id_subject_id_section_academic_year_id_semester_id_title ON d1_assignment(faculty_id, subject_id, section, academic_year_id, semester_id, title);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_assignment_submission_assignment_id_student_id_attempt ON d1_assignment_submission(assignment_id, student_id, attempt);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_faculty_id_status ON d1_assignment_submission(faculty_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_student_id_submitted_at ON d1_assignment_submission(student_id, submitted_at);
CREATE INDEX IF NOT EXISTS ix_d1_assignment_submission_submitted_at ON d1_assignment_submission(submitted_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_attendance_student_id_subject_id_section_academic_year_id_semester_id_attendance_date ON d1_attendance(student_id, subject_id, section, academic_year_id, semester_id, attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_faculty_id_assignment_id_attendance_date ON d1_attendance(faculty_id, assignment_id, attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_program_id_branch_id_semester_id_section_attendance_date ON d1_attendance(program_id, branch_id, semester_id, section, attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_attendance_student_id_attendance_date ON d1_attendance(student_id, attendance_date);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_actor_user_id_created_at ON d1_audit_log(actor_user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_module_created_at ON d1_audit_log(module, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_action_created_at ON d1_audit_log(action, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_audit_log_created_at ON d1_audit_log(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_backlog_student_id_subject_id ON d1_backlog(student_id, subject_id);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_student_id_status ON d1_backlog(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_backlog_program_id_branch_id_semester_id_status ON d1_backlog(program_id, branch_id, semester_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_branch_program_id_code ON d1_branch(program_id, code);
CREATE INDEX IF NOT EXISTS ix_d1_campus_event_status_start_date ON d1_campus_event(status, start_date);
CREATE INDEX IF NOT EXISTS ix_d1_chat_message_room_id_created_at ON d1_chat_message(room_id, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_student_id_faculty_id_subject_id_status ON d1_conversation(student_id, faculty_id, subject_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_participant_ids ON d1_conversation(participant_ids);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_last_message_at ON d1_conversation(last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_cumulative_result_program_id_branch_id_cgpa ON d1_cumulative_result(program_id, branch_id, cgpa);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_curriculum_program_id_branch_id_academic_year_id_semester_id_version ON d1_curriculum(program_id, branch_id, academic_year_id, semester_id, version);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_device_token_user_id_token ON d1_device_token(user_id, token);
CREATE INDEX IF NOT EXISTS ix_d1_device_token_user_id_is_active ON d1_device_token(user_id, is_active);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_student_id_status ON d1_discussion(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_faculty_id_status ON d1_discussion(faculty_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_subject_id_status ON d1_discussion(subject_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_program_id_branch_id_semester_id ON d1_discussion(program_id, branch_id, semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_status_last_message_at ON d1_discussion(status, last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_created_at ON d1_discussion(created_at);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_discussion_id_created_at ON d1_discussion_message(discussion_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_event_registration_event_id_user_id ON d1_event_registration(event_id, user_id);
CREATE INDEX IF NOT EXISTS ix_d1_event_registration_user_id_status ON d1_event_registration(user_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_exam_room_status_capacity ON d1_exam_room(status, capacity);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_exam_schedule_examination_subject_branch_section ON d1_exam_schedule(examination, subject, branch, section);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_room_id_exam_date_status ON d1_exam_schedule(room_id, exam_date, status);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_examination_id_subject_id_branch_id_semester_id_section ON d1_exam_schedule(examination_id, subject_id, branch_id, semester_id, section);
CREATE INDEX IF NOT EXISTS ix_d1_exam_schedule_program_id_branch_id_semester_id_exam_date ON d1_exam_schedule(program_id, branch_id, semester_id, exam_date);
CREATE INDEX IF NOT EXISTS ix_d1_examination_program_id_branch_id_academic_year_id_semester_id_status ON d1_examination(program_id, branch_id, academic_year_id, semester_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_examination_start_date_end_date ON d1_examination(start_date, end_date);
CREATE INDEX IF NOT EXISTS ix_d1_internship_student_id_status ON d1_internship(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_internship_mentor_faculty_id_verification_status ON d1_internship(mentor_faculty_id, verification_status);
CREATE INDEX IF NOT EXISTS ix_d1_internship_program_id_branch_id_semester_id ON d1_internship(program_id, branch_id, semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_internship_company_name_internship_type ON d1_internship(company_name, internship_type);
CREATE INDEX IF NOT EXISTS ix_d1_internship_start_date_end_date ON d1_internship(start_date, end_date);
CREATE INDEX IF NOT EXISTS ix_d1_internship_created_at ON d1_internship(created_at);
CREATE INDEX IF NOT EXISTS ix_d1_library_book_category_status ON d1_library_book(category, status);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_user_id_status ON d1_library_transaction(user_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_book_id_status ON d1_library_transaction(book_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_library_transaction_due_date_status ON d1_library_transaction(due_date, status);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_marks_student_id_examination_id_subject_id_attempt ON d1_marks(student_id, examination_id, subject_id, attempt);
CREATE INDEX IF NOT EXISTS ix_d1_marks_program_id_branch_id_semester_id_academic_year_id ON d1_marks(program_id, branch_id, semester_id, academic_year_id);
CREATE INDEX IF NOT EXISTS ix_d1_marks_examination_id_subject_id_status ON d1_marks(examination_id, subject_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_student_id_status ON d1_marks(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_marks_faculty_id_examination_id ON d1_marks(faculty_id, examination_id);
CREATE INDEX IF NOT EXISTS ix_d1_message_conversation_id_created_at ON d1_message(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_message_conversation_id_is_read ON d1_message(conversation_id, is_read);
CREATE INDEX IF NOT EXISTS ix_d1_notice_status_publish_at ON d1_notice(status, publish_at);
CREATE INDEX IF NOT EXISTS ix_d1_notice_target_type_status ON d1_notice(target_type, status);
CREATE INDEX IF NOT EXISTS ix_d1_notice_created_at ON d1_notice(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_notice_read_notice_id_user_id ON d1_notice_read(notice_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_notification_user_id_notice_id ON d1_notification(user_id, notice_id) WHERE notice_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_d1_notification_user_id_is_read_created_at ON d1_notification(user_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_notification_created_at ON d1_notification(created_at);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_placement_application_drive_id_student_id ON d1_placement_application(drive_id, student_id);
CREATE INDEX IF NOT EXISTS ix_d1_placement_application_student_id_status ON d1_placement_application(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_placement_drive_status_application_deadline ON d1_placement_drive(status, application_deadline);
CREATE INDEX IF NOT EXISTS ix_d1_project_student_id_status ON d1_project(student_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_project_mentor_faculty_id_review_status ON d1_project(mentor_faculty_id, review_status);
CREATE INDEX IF NOT EXISTS ix_d1_project_program_id_branch_id_semester_id ON d1_project(program_id, branch_id, semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_project_created_at ON d1_project(created_at);
CREATE INDEX IF NOT EXISTS ix_d1_project_student_id_semester_id_project_type_title ON d1_project(student_id, semester_id, project_type, title);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_status_deadline ON d1_scholarship(status, deadline);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_scholarship_application_scholarship_id_student_id ON d1_scholarship_application(scholarship_id, student_id);
CREATE INDEX IF NOT EXISTS ix_d1_scholarship_application_student_id_status ON d1_scholarship_application(student_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_semester_program_id_branch_id_academic_year_id_semester_number ON d1_semester(program_id, branch_id, academic_year_id, semester_number);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_semester_result_student_id_semester_id ON d1_semester_result(student_id, semester_id);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_program_id_branch_id_semester_id_publication_status ON d1_semester_result(program_id, branch_id, semester_id, publication_status);
CREATE INDEX IF NOT EXISTS ix_d1_semester_result_student_id_publication_status ON d1_semester_result(student_id, publication_status);
CREATE INDEX IF NOT EXISTS ix_d1_student_program_branch_current_semester_batch ON d1_student(program, branch, current_semester, batch);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_subject_id_visibility_status ON d1_study_material(subject_id, visibility, status);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_faculty_id_status ON d1_study_material(faculty_id, status);
CREATE INDEX IF NOT EXISTS ix_d1_study_material_program_id_branch_id_semester_id_visibility ON d1_study_material(program_id, branch_id, semester_id, visibility);
CREATE INDEX IF NOT EXISTS ix_d1_subject_branch_id_subject_code ON d1_subject(branch_id, subject_code);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_syllabus_program_id_branch_id_academic_year_id_semester_id_subject_id_version ON d1_syllabus(program_id, branch_id, academic_year_id, semester_id, subject_id, version);
CREATE INDEX IF NOT EXISTS ix_d1_teaching_assignment_faculty_id_subject_id_semester_id_academic_year_id_section_component ON d1_teaching_assignment(faculty_id, subject_id, semester_id, academic_year_id, section, component);
