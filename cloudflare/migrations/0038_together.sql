-- Additive: no updates to previous letters, decks, photos or study records.
CREATE TABLE IF NOT EXISTS gift_words (
 id TEXT PRIMARY KEY, sender TEXT NOT NULL CHECK(sender IN ('lynn','david')),
 word TEXT NOT NULL, meaning TEXT NOT NULL, note TEXT NOT NULL,
 created INTEGER NOT NULL, answer TEXT, answered INTEGER,
 lynn_star INTEGER NOT NULL DEFAULT 0, david_star INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS gift_word_date ON gift_words(created DESC,id);
CREATE TABLE IF NOT EXISTS twin_letters (
 id TEXT PRIMARY KEY, sender TEXT NOT NULL CHECK(sender IN ('lynn','david')),
 created INTEGER NOT NULL, opens INTEGER NOT NULL, first_letter TEXT NOT NULL,
 second_letter TEXT, joined INTEGER, CHECK(opens>created)
);
CREATE INDEX IF NOT EXISTS twin_created ON twin_letters(created DESC,id);
CREATE INDEX IF NOT EXISTS twin_opens ON twin_letters(opens);
CREATE TABLE IF NOT EXISTS report_review (
 id TEXT PRIMARY KEY REFERENCES word_reports(id) ON DELETE CASCADE, reviewed INTEGER NOT NULL
);
