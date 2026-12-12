-- ==============================================================================
-- KIST DIGITAL COLLEGE PORTAL PRO — CLOUDFLARE D1 INITIAL SCHEMA
-- ==============================================================================
-- Migration: 0001_initial_schema.sql
-- Description: Relational database schema replacing MongoDB for Cloudflare D1
-- ==============================================================================

-- 1. Users & Authentication
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT CHECK(role IN ('OWNER', 'ADMIN', 'FACULTY', 'STUDENT')) NOT NULL,
    status TEXT DEFAULT 'ACTIVE',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Students Profile
CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    roll_no TEXT UNIQUE NOT NULL,
    registration_no TEXT,
    course TEXT NOT NULL,
    branch TEXT NOT NULL,
    semester INTEGER NOT NULL,
    academic_year TEXT NOT NULL,
    phone TEXT,
    guardian_name TEXT,
    guardian_phone TEXT,
    address TEXT,
    admission_status TEXT DEFAULT 'ADMITTED',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Faculty Profile
CREATE TABLE IF NOT EXISTS faculty (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    faculty_id TEXT UNIQUE NOT NULL,
    department TEXT NOT NULL,
    designation TEXT NOT NULL,
    qualification TEXT,
    phone TEXT,
    specialization TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Departments, Courses & Subjects
CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    hod_id TEXT REFERENCES faculty(id)
);

CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    department_id TEXT REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    course_id TEXT REFERENCES courses(id),
    semester INTEGER NOT NULL,
    credits INTEGER DEFAULT 3
);

-- 5. Admissions
CREATE TABLE IF NOT EXISTS admissions (
    id TEXT PRIMARY KEY,
    applicant_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    course_preference TEXT NOT NULL,
    branch_preference TEXT NOT NULL,
    guardian_name TEXT,
    guardian_phone TEXT,
    qualification_details TEXT,
    status TEXT CHECK(status IN ('NEW', 'UNDER_REVIEW', 'SHORTLISTED', 'APPROVED', 'REJECTED', 'ADMITTED')) DEFAULT 'NEW',
    documents_json TEXT,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Study Materials & Google Drive Links
CREATE TABLE IF NOT EXISTS study_materials (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    subject_id TEXT REFERENCES subjects(id),
    course TEXT,
    branch TEXT,
    semester INTEGER,
    drive_file_id TEXT NOT NULL,
    drive_web_view_link TEXT NOT NULL,
    file_name TEXT NOT NULL,
    mime_type TEXT,
    file_size INTEGER,
    uploaded_by TEXT REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 7. Assignments & Submissions
CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    subject_id TEXT REFERENCES subjects(id),
    deadline DATETIME NOT NULL,
    drive_file_id TEXT,
    drive_web_view_link TEXT,
    created_by TEXT REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assignment_submissions (
    id TEXT PRIMARY KEY,
    assignment_id TEXT REFERENCES assignments(id) ON DELETE CASCADE,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    drive_file_id TEXT NOT NULL,
    drive_web_view_link TEXT NOT NULL,
    marks REAL,
    feedback TEXT,
    status TEXT CHECK(status IN ('SUBMITTED', 'GRADED', 'RETURNED')) DEFAULT 'SUBMITTED',
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 8. Notices & Circulars
CREATE TABLE IF NOT EXISTS notices (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT DEFAULT 'GENERAL',
    target_role TEXT DEFAULT 'ALL',
    drive_file_id TEXT,
    drive_web_view_link TEXT,
    published_by TEXT REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 9. Attendance & Results
CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    subject_id TEXT REFERENCES subjects(id),
    date DATE NOT NULL,
    status TEXT CHECK(status IN ('PRESENT', 'ABSENT', 'EXCUSED')) NOT NULL,
    recorded_by TEXT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS results (
    id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    subject_id TEXT REFERENCES subjects(id),
    internal_marks REAL DEFAULT 0,
    external_marks REAL DEFAULT 0,
    practical_marks REAL DEFAULT 0,
    total_marks REAL DEFAULT 0,
    grade TEXT,
    semester INTEGER NOT NULL,
    academic_year TEXT NOT NULL
);

-- 10. Chat & Discussions
CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    sender_id TEXT REFERENCES users(id),
    room_id TEXT NOT NULL,
    message TEXT NOT NULL,
    attachment_drive_link TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 11. Application Settings & Encrypted Integrations
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS integration_secrets (
    integration_name TEXT PRIMARY KEY,
    encrypted_credentials TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 12. Audit & Activity Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    action TEXT NOT NULL,
    module TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_students_roll ON students(roll_no);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id, date);
CREATE INDEX IF NOT EXISTS idx_results_student ON results(student_id, semester);
CREATE INDEX IF NOT EXISTS idx_chat_room ON chat_messages(room_id, created_at);
