-- Private Care progress only. No changes to existing learning or universe tables.
CREATE TABLE IF NOT EXISTS david_math_progress (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CHECK (revision > 0),
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
