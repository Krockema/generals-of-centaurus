-- What a campaign last reported it owns, and why it no longer counts for the leaderboard. Read by worker/index.js.
ALTER TABLE runs ADD COLUMN books TEXT;  -- JSON: d the day of the last report, the rest the most seen so far (BOOKS)
ALTER TABLE runs ADD COLUMN bad TEXT;    -- the first number that could not be, empty while the campaign counts

-- The secret behind the seal on exported campaigns. Made here, never leaves the database.
CREATE TABLE seal_key (k TEXT NOT NULL);
INSERT INTO seal_key VALUES (lower(hex(randomblob(32))));
