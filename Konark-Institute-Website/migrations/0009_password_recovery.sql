-- Step 3 continuation: durable password reset and single-use owner recovery.
CREATE TABLE IF NOT EXISTS kist_password_reset_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('STUDENT','TEACHER')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0,1)),
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES d1_user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_password_reset_user_active ON kist_password_reset_tokens(user_id,used,expires_at);
CREATE INDEX IF NOT EXISTS ix_password_reset_expiry ON kist_password_reset_tokens(expires_at);

CREATE TABLE IF NOT EXISTS auth_recovery_attempts (
  id TEXT PRIMARY KEY NOT NULL,
  ip_address TEXT NOT NULL,
  identifier_hash TEXT NOT NULL,
  flow TEXT NOT NULL CHECK (flow IN ('FORGOT_PASSWORD','OWNER_RECOVERY')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ix_auth_recovery_attempts_ip_created ON auth_recovery_attempts(ip_address,created_at);

CREATE TABLE IF NOT EXISTS owner_recovery_uses (
  id TEXT PRIMARY KEY NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  owner_user_id TEXT NOT NULL,
  used_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES d1_user(id) ON DELETE CASCADE
);
