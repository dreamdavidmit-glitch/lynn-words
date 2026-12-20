-- Independent from legacy twin_letters; no data conversion.
CREATE TABLE IF NOT EXISTS paired_capsules (
 id TEXT PRIMARY KEY, sender TEXT NOT NULL CHECK(sender IN ('david','lynn')),
 title TEXT NOT NULL, invitation TEXT NOT NULL, theme TEXT NOT NULL,
 created INTEGER NOT NULL, opens INTEGER NOT NULL,
 accepted INTEGER, declined INTEGER, reveal INTEGER,
 david_letter TEXT, lynn_letter TEXT, david_rev INTEGER DEFAULT 0, lynn_rev INTEGER DEFAULT 0,
 david_seal INTEGER, lynn_seal INTEGER, david_ready INTEGER, lynn_ready INTEGER,
 david_reply TEXT, lynn_reply TEXT
);
CREATE INDEX IF NOT EXISTS paired_capsules_created ON paired_capsules(created DESC,id);
