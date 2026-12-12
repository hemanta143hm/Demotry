-- ==============================================================================
-- KIST DIGITAL COLLEGE PORTAL PRO — ADVANCED CLOUDFLARE D1 MIGRATION
-- ==============================================================================
-- Migration: 0002_advanced_schema.sql
-- Description: Adds Placements, Chat Groups, Digital IDs, and Advanced Analytics tables
-- ==============================================================================

-- 1. Placements & Company Drives
CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    industry TEXT,
    website TEXT,
    contact_email TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS job_postings (
    id TEXT PRIMARY KEY,
    company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    package_lpa REAL,
    eligibility_cgpa REAL DEFAULT 6.0,
    eligible_branches TEXT, -- JSON array or comma-separated
    deadline DATETIME NOT NULL,
    status TEXT CHECK(status IN ('OPEN', 'CLOSED', 'COMPLETED')) DEFAULT 'OPEN',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS placement_applications (
    id TEXT PRIMARY KEY,
    job_id TEXT REFERENCES job_postings(id) ON DELETE CASCADE,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    resume_drive_link TEXT,
    status TEXT CHECK(status IN ('APPLIED', 'SHORTLISTED', 'INTERVIEW', 'SELECTED', 'REJECTED')) DEFAULT 'APPLIED',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Digital Student ID Verifications
CREATE TABLE IF NOT EXISTS digital_ids (
    id TEXT PRIMARY KEY,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    qr_token TEXT UNIQUE NOT NULL,
    issued_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    status TEXT CHECK(status IN ('ACTIVE', 'REVOKED', 'EXPIRED')) DEFAULT 'ACTIVE'
);

-- 3. Advanced Chat Groups & Presence
CREATE TABLE IF NOT EXISTS chat_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    created_by TEXT REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_group_members (
    group_id TEXT REFERENCES chat_groups(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'MEMBER',
    PRIMARY KEY (group_id, user_id)
);

-- 4. System Health & Error Logs
CREATE TABLE IF NOT EXISTS system_logs (
    id TEXT PRIMARY KEY,
    level TEXT CHECK(level IN ('INFO', 'WARN', 'ERROR', 'SECURITY')) DEFAULT 'INFO',
    source TEXT NOT NULL,
    message TEXT NOT NULL,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
