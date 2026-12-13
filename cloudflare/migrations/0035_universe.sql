-- Only the two existing principals can enter this universe. Dates are Beijing civil days.
CREATE TABLE IF NOT EXISTS universe_items (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('lynn','david')),
  kind TEXT NOT NULL,
  parent TEXT,
  audience TEXT NOT NULL CHECK (audience IN ('lynn','david','private','shared')),
  title TEXT NOT NULL,
  event_day TEXT NOT NULL,
  style TEXT NOT NULL,
  detail TEXT NOT NULL,
  delivery INTEGER NOT NULL DEFAULT 0,
  agreed INTEGER NOT NULL DEFAULT 1,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  op TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS universe_visible ON universe_items(deleted, audience, delivery, id);
CREATE INDEX IF NOT EXISTS universe_parent ON universe_items(parent, deleted);
CREATE INDEX IF NOT EXISTS universe_day ON universe_items(author, kind, event_day);
CREATE UNIQUE INDEX IF NOT EXISTS universe_one_personal ON universe_items(author,kind)
  WHERE kind IN ('personal','settings') AND deleted=0;
CREATE TABLE IF NOT EXISTS universe_marks (
  viewer TEXT NOT NULL, item TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0,
  opened INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(viewer,item)
);
CREATE TABLE IF NOT EXISTS universe_files (
  id TEXT PRIMARY KEY, author TEXT NOT NULL, item TEXT,
  mime TEXT NOT NULL, bytes INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS universe_storage ON universe_files(author,item,created);
CREATE TABLE IF NOT EXISTS universe_parts (
  file TEXT NOT NULL REFERENCES universe_files(id) ON DELETE CASCADE,
  part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(file,part)
);
-- Attach only staged uploads by this author. Cleanup is coupled to the successful CAS.
CREATE TRIGGER IF NOT EXISTS universe_attach AFTER INSERT ON universe_items BEGIN
  UPDATE universe_files SET item=NEW.id WHERE author=NEW.author AND item IS NULL
    AND id IN (SELECT value FROM json_each(NEW.detail,'$.files'));
END;
CREATE TRIGGER IF NOT EXISTS universe_revise AFTER UPDATE OF detail ON universe_items BEGIN
  DELETE FROM universe_files WHERE author=NEW.author AND item=NEW.id
    AND id NOT IN (SELECT value FROM json_each(NEW.detail,'$.files'));
  UPDATE universe_files SET item=NEW.id WHERE author=NEW.author AND item IS NULL
    AND id IN (SELECT value FROM json_each(NEW.detail,'$.files'));
  DELETE FROM universe_marks WHERE item=NEW.id AND NEW.deleted=1;
END;
-- No camera or trail is stored. Only an explicitly requested, expiring invitation.
CREATE TABLE IF NOT EXISTS universe_invites (
  host TEXT PRIMARY KEY, nonce TEXT NOT NULL, expires INTEGER NOT NULL, accepted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS universe_cameras (
  nonce TEXT NOT NULL, author TEXT NOT NULL, pose TEXT NOT NULL, expires INTEGER NOT NULL,
  PRIMARY KEY(nonce,author)
);
CREATE TRIGGER IF NOT EXISTS universe_leave AFTER DELETE ON universe_invites BEGIN
  DELETE FROM universe_cameras WHERE nonce=OLD.nonce;
END;
