CREATE TABLE IF NOT EXISTS david_care_presence (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_seen_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS david_daily_moods (
  day TEXT PRIMARY KEY,
  note TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
