CREATE TABLE IF NOT EXISTS word_reports (
 id TEXT PRIMARY KEY, author TEXT NOT NULL, book TEXT NOT NULL, ref TEXT NOT NULL,
 word TEXT NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL, playback TEXT NOT NULL,
 created INTEGER NOT NULL, resolved INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS word_reports_feed ON word_reports(resolved,created);
CREATE INDEX IF NOT EXISTS word_reports_owner ON word_reports(author,created);
CREATE TABLE IF NOT EXISTS day_sharing (
 who TEXT PRIMARY KEY CHECK(who IN ('david','lynn')), since_day TEXT NOT NULL
);
