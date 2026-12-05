CREATE TABLE IF NOT EXISTS lynn_listening_progress (
  pack_id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  summary TEXT NOT NULL
);
