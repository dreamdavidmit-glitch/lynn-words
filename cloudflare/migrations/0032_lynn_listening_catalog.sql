CREATE TABLE IF NOT EXISTS lynn_listening_catalog (
  pack_id TEXT NOT NULL,
  unit_key TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (pack_id, unit_key)
);
