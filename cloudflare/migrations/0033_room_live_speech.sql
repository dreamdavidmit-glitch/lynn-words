CREATE TABLE IF NOT EXISTS room_live_speech (
  role TEXT NOT NULL,
  visit TEXT NOT NULL,
  id TEXT NOT NULL,
  zone TEXT NOT NULL,
  text TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (role,visit,id)
);
CREATE INDEX IF NOT EXISTS room_live_speech_sent ON room_live_speech(sent_at);
