-- ==============================================================================
-- KIST DIGITAL COLLEGE PORTAL PRO — SOC, EMAIL & SUPPORT D1 SCHEMA
-- ==============================================================================
-- Migration: 0003_soc_support_email.sql
-- Description: Adds tables for SOC cybersecurity alerts, support tickets, email queue,
--              login attempts, and security incident response.
-- ==============================================================================

-- 1. Authentication & Login Attempts (SOC Module 1.1)
CREATE TABLE IF NOT EXISTS login_attempts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    ip_address TEXT,
    success INTEGER NOT NULL, -- 1 for SUCCESS, 0 for FAILED
    failure_reason TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Security Alerts & Incidents (SOC Module 1.2)
CREATE TABLE IF NOT EXISTS security_alerts (
    id TEXT PRIMARY KEY,
    severity TEXT CHECK(severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')) DEFAULT 'INFO',
    title TEXT NOT NULL,
    affected_account TEXT,
    source_ip TEXT,
    reason TEXT NOT NULL,
    attempt_count INTEGER DEFAULT 1,
    status TEXT CHECK(status IN ('NEW', 'INVESTIGATING', 'CONTAINED', 'RESOLVED', 'CLOSED')) DEFAULT 'NEW',
    assigned_analyst TEXT REFERENCES users(id),
    resolution_notes TEXT,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. IT Support Tickets (IT Operations Module 2.3)
CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    category TEXT NOT NULL,
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    attachment_link TEXT,
    priority TEXT CHECK(priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')) DEFAULT 'MEDIUM',
    assigned_staff TEXT REFERENCES users(id),
    status TEXT CHECK(status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_USER', 'RESOLVED', 'CLOSED')) DEFAULT 'OPEN',
    resolution_notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Email Job Queue & Logs (Email Communication Module 3.5)
CREATE TABLE IF NOT EXISTS email_jobs (
    id TEXT PRIMARY KEY,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    status TEXT CHECK(status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED')) DEFAULT 'PENDING',
    retry_count INTEGER DEFAULT 0,
    next_retry_at DATETIME,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. Notification Preferences & Center (Module 4)
CREATE TABLE IF NOT EXISTS notification_preferences (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    email_notifications INTEGER DEFAULT 1,
    push_notifications INTEGER DEFAULT 1,
    assignment_alerts INTEGER DEFAULT 1,
    security_alerts INTEGER DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts(email, created_at);
CREATE INDEX IF NOT EXISTS idx_security_alerts_status ON security_alerts(status, severity);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON support_tickets(user_id, status);
CREATE INDEX IF NOT EXISTS idx_email_jobs_status ON email_jobs(status, next_retry_at);
