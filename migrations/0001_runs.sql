-- One row per campaign that was started or opened at the game's address. It is on the leaderboard once it has a name.
CREATE TABLE runs (
  n INTEGER PRIMARY KEY,        -- public number of the row
  id TEXT NOT NULL UNIQUE,      -- secret, known only to the player's campaign
  side INTEGER NOT NULL,        -- 0 Concord, 2 Iskari, 3 Foundry
  start INTEGER NOT NULL,       -- when the server first saw the campaign, in ms
  day INTEGER NOT NULL,         -- latest day of the game it has reported
  win INTEGER,                  -- day the goal was reached
  name TEXT,
  at INTEGER                    -- when it was entered, in ms
);
CREATE INDEX board ON runs (side, win, at) WHERE name IS NOT NULL;
