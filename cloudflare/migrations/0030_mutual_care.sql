CREATE TABLE david_companionship (
  id INTEGER PRIMARY KEY CHECK(id=1),
  active_until TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE david_scheduled_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL,
  scheduled_for TEXT NOT NULL,
  created_at TEXT NOT NULL,
  delivered_at TEXT
);
CREATE INDEX david_scheduled_due ON david_scheduled_messages(delivered_at,scheduled_for);
-- Marking the schedule delivered and inserting the inbox message are one statement.
CREATE TRIGGER deliver_david_scheduled AFTER UPDATE OF delivered_at ON david_scheduled_messages
WHEN OLD.delivered_at IS NULL AND NEW.delivered_at IS NOT NULL
BEGIN
  INSERT INTO messages(sender,body,created_at,read_at)
  VALUES ('lynn',NEW.body,NEW.scheduled_for,NULL);
END;
CREATE TABLE david_surprise_letters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL,
  gift TEXT NOT NULL,
  unlock_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  opened_at TEXT
);
CREATE INDEX david_surprise_unlock ON david_surprise_letters(opened_at,unlock_date);
CREATE TABLE david_daily_cards (
  day TEXT PRIMARY KEY,
  template INTEGER CHECK (template BETWEEN 1 AND 12),
  content_type TEXT,
  blob_data BLOB,
  CHECK ((template IS NOT NULL AND blob_data IS NULL AND content_type IS NULL)
      OR (template IS NULL AND blob_data IS NOT NULL AND content_type IS NOT NULL))
);
CREATE TABLE david_daily_checkins (
  day TEXT PRIMARY KEY,
  checked_at TEXT NOT NULL
);
CREATE TABLE david_room_wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_key TEXT NOT NULL UNIQUE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 180),
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')),
  cost INTEGER,
  decided_at TEXT,
  CHECK ((status='pending' AND cost IS NULL AND decided_at IS NULL)
    OR (status='declined' AND cost IS NULL AND decided_at IS NOT NULL)
    OR (status='approved' AND cost>=0 AND cost IS NOT NULL AND decided_at IS NOT NULL))
);
