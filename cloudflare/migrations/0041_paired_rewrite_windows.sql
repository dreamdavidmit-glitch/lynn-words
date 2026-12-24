-- Administrative, one-use permissions only. No letters, drafts or photos here.
-- No public endpoint creates a window. Resealing consumes it by advancing the
-- author's revision in the very same update which replaces the sealed letter.
CREATE TABLE IF NOT EXISTS paired_rewrite_windows (
  capsule_id TEXT NOT NULL REFERENCES paired_capsules(id),
  author TEXT NOT NULL CHECK(author IN ('david','lynn')),
  sealed_at INTEGER NOT NULL,
  sealed_rev INTEGER NOT NULL CHECK(sealed_rev > 0),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL CHECK(ends_at > starts_at AND ends_at - starts_at <= 86400000),
  PRIMARY KEY (capsule_id, author)
);
