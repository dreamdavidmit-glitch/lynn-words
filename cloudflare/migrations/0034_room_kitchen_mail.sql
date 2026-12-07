CREATE TABLE IF NOT EXISTS room_kitchen_mail (
  sender TEXT NOT NULL CHECK(sender IN ('lynn','david')),
  request_id TEXT NOT NULL,
  packet TEXT NOT NULL,
  created_at TEXT NOT NULL,
  taken_at TEXT,
  PRIMARY KEY (sender, request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS room_kitchen_one_pending
  ON room_kitchen_mail(sender) WHERE taken_at IS NULL;
CREATE INDEX IF NOT EXISTS room_kitchen_latest
  ON room_kitchen_mail(sender, created_at DESC, request_id DESC);
