-- Opt-in is independent for each authenticated account. No source notes are copied here.
CREATE TABLE IF NOT EXISTS diary_consent(
 actor TEXT PRIMARY KEY CHECK(actor IN ('lynn','david')), since INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shared_diary(
 day TEXT PRIMARY KEY, story TEXT, claim TEXT, lease INTEGER NOT NULL DEFAULT 0,
 attempts INTEGER NOT NULL DEFAULT 0, written INTEGER
);
