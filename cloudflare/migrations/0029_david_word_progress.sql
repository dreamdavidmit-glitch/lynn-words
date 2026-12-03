CREATE TABLE IF NOT EXISTS david_word_progress (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  payload TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS david_word_presence (
  id INTEGER PRIMARY KEY CHECK(id=1),
  last_seen INTEGER NOT NULL
);
