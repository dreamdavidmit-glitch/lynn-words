-- Additive. No copy of or write to V1 items, trash, devices or auth.
-- Unapproved suggestions are private to David and his paired computers.
CREATE TABLE IF NOT EXISTS scholar_advice (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL UNIQUE CHECK (revision > 0),
  payload TEXT NOT NULL CHECK (json_valid(payload) AND json_type(payload) = 'object'),
  origin TEXT NOT NULL CHECK (origin IN ('mcp','guide','claudy')),
  status TEXT NOT NULL CHECK (status IN ('pending','later','accepted','dismissed')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  plan_id TEXT UNIQUE,
  CHECK ((status='accepted') = (plan_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS scholar_advice_queue ON scholar_advice(status,revision DESC);

-- This matches inbox ORDER BY without sorting archived message contents.
CREATE INDEX IF NOT EXISTS scholar_advice_feed ON scholar_advice((status IN ('pending','later')) DESC,revision DESC);

-- Idempotent, bounded requests. Only the opaque ID and timing are recorded,
-- not prompts, API keys or a copy of the user's plan.
CREATE TABLE IF NOT EXISTS scholar_coach_use (
  request_id TEXT PRIMARY KEY NOT NULL,
  day TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  daily INTEGER NOT NULL CHECK (daily IN (0,1)),
  expired INTEGER NOT NULL DEFAULT 0 CHECK (expired IN (0,1))
);
CREATE UNIQUE INDEX IF NOT EXISTS scholar_coach_daily ON scholar_coach_use(day) WHERE daily=1 AND expired=0;
CREATE INDEX IF NOT EXISTS scholar_coach_counts ON scholar_coach_use(day,started_at);
