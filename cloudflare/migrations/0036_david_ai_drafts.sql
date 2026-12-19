CREATE TABLE IF NOT EXISTS david_ai_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('mood','letter','note')),
  text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 3000),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS david_ai_drafts_recent ON david_ai_drafts(created_at DESC,id DESC);
