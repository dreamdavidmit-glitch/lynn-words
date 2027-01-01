-- One private planning board. A migration replay must not reset either list.
CREATE TABLE IF NOT EXISTS scholar_board (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL CHECK (version >= 0),
  updated_at INTEGER NOT NULL CHECK (updated_at >= 0),
  items TEXT NOT NULL CHECK (json_valid(items) AND json_type(items) = 'array'),
  trash TEXT NOT NULL CHECK (json_valid(trash) AND json_type(trash) = 'array'),
  CHECK (length(CAST(items AS BLOB)) + length(CAST(trash AS BLOB)) <= 1800000)
);
INSERT OR IGNORE INTO scholar_board (id, version, updated_at, items, trash)
VALUES (1, 0, 0, '[]', '[]');

-- Durable receipts are fingerprints, never a second copy of planning content.
CREATE TABLE IF NOT EXISTS scholar_ops (
  op_id TEXT PRIMARY KEY NOT NULL,
  version INTEGER NOT NULL UNIQUE CHECK (version > 0),
  request_hash TEXT NOT NULL CHECK (length(request_hash) = 64)
);

CREATE TABLE IF NOT EXISTS scholar_devices (
  id TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS scholar_devices_created ON scholar_devices (created_at);
CREATE INDEX IF NOT EXISTS scholar_devices_active ON scholar_devices (expires_at)
  WHERE revoked_at IS NULL;
