-- Keep checking the unread badge proportional to pending letters, not to the entire history.
CREATE INDEX IF NOT EXISTS messages_pending_by_sender
  ON messages (sender, photo_id) WHERE read_at IS NULL;
