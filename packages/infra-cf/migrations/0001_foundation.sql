CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at INTEGER NOT NULL
);
CREATE TABLE invitations (
  token_hash TEXT PRIMARY KEY NOT NULL,
  expires_at INTEGER NOT NULL,
  claimed_by TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin'))
);
CREATE INDEX invitations_expiry ON invitations(expires_at);

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL CHECK (counter >= 0),
  created_at INTEGER NOT NULL
);
CREATE INDEX passkeys_user ON passkeys(user_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE challenges (
  id TEXT PRIMARY KEY NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'login', 'add-proof', 'add')),
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  user_id TEXT,
  session_hash TEXT,
  invite_hash TEXT,
  display_name TEXT
);
CREATE INDEX challenges_expiry ON challenges(expires_at);

CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY NOT NULL,
  hits INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX rate_expiry ON rate_limits(expires_at);

CREATE TABLE idempotency (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  operation TEXT NOT NULL CHECK (operation = 'profile.update'),
  request_key TEXT NOT NULL,
  digest TEXT NOT NULL,
  response TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, operation, request_key)
) WITHOUT ROWID;
CREATE INDEX idempotency_expiry ON idempotency(expires_at);

CREATE TRIGGER apply_profile_update AFTER INSERT ON idempotency
WHEN NEW.operation = 'profile.update'
BEGIN
  UPDATE users SET
    display_name = json_extract(NEW.response, '$.displayName'),
    version = json_extract(NEW.response, '$.version')
  WHERE id = NEW.user_id;
END;

CREATE TABLE operational_logs (
  id INTEGER PRIMARY KEY,
  event TEXT NOT NULL CHECK (event IN ('db_failure', 'cleanup_failure', 'quota_warning', 'quota_restricted')),
  time_bucket INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  UNIQUE (event, time_bucket)
);
CREATE INDEX logs_expiry ON operational_logs(expires_at);

CREATE TABLE quota_snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  percent REAL NOT NULL CHECK (percent >= 0),
  observed_at INTEGER NOT NULL
);
