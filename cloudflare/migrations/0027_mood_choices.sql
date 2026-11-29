ALTER TABLE david_daily_moods ADD COLUMN level TEXT CHECK (level IN ('exhausted','tired','low','okay','good','excited'));
ALTER TABLE moods ADD COLUMN feeling TEXT CHECK (feeling IN ('exhausted','low','excited'));
