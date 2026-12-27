-- Totals over all players, one row per day. Read by worker/stats.js.
CREATE TABLE stat_day (
  day TEXT PRIMARY KEY,
  reports INTEGER NOT NULL DEFAULT 0,
  players INTEGER NOT NULL DEFAULT 0,
  seconds INTEGER NOT NULL DEFAULT 0,
  battles INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  lost INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

-- Who was already counted today: hashes that mean nothing without the day's salt. Both go when a new day starts.
CREATE TABLE stat_seen (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  reports INTEGER NOT NULL,
  seconds INTEGER NOT NULL,
  battles INTEGER NOT NULL,
  PRIMARY KEY (day, who)
) WITHOUT ROWID;

CREATE TABLE stat_salt (
  day TEXT PRIMARY KEY,
  salt TEXT NOT NULL
) WITHOUT ROWID;
