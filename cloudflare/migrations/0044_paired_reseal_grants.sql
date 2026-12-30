-- Admin-issued, single-use access to one author's exact sealed revision.
-- The original letter stays sealed until an atomic reseal advances its revision.
-- No end time, content column or client-side way to issue a grant.
CREATE TABLE IF NOT EXISTS paired_reseal_grants (
  capsule_id TEXT NOT NULL REFERENCES paired_capsules(id),
  author TEXT NOT NULL CHECK (author IN ('david','lynn')),
  sealed_at INTEGER NOT NULL,
  sealed_rev INTEGER NOT NULL CHECK (sealed_rev > 0),
  issued_at INTEGER NOT NULL,
  revoked_at INTEGER,
  PRIMARY KEY (capsule_id, author)
);
