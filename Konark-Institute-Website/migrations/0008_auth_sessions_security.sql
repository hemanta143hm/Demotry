-- Step 3: persistent authentication sessions and security controls.
-- d1_user is the canonical source of accounts; this avoids split-brain auth
-- between the transitional users table and normalized model schema.
CREATE TABLE IF NOT EXISTS auth_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  token_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  ip_address TEXT,
  user_agent TEXT,
  FOREIGN KEY (user_id) REFERENCES d1_user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_user_active ON auth_sessions(user_id, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_expiry ON auth_sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_security_events (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT,
  event_type TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES d1_user(id) ON DELETE SET NULL,
  CHECK (json_valid(details_json))
);
CREATE INDEX IF NOT EXISTS ix_auth_security_events_user_created ON auth_security_events(user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_auth_security_events_type_created ON auth_security_events(event_type, created_at);
