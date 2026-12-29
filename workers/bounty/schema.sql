-- The bug bounty Worker's D1 database (zoka-bounty), from Season 2 on.
-- Times are milliseconds since the epoch. Reports and payout addresses are
-- stored as the browser encrypted them, to the season's key: the server
-- keeps only the metadata in the clear.
--
--   npx wrangler d1 execute zoka-bounty --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS accounts (
  github_id INTEGER PRIMARY KEY,
  login TEXT NOT NULL,
  account_created_at INTEGER NOT NULL,
  first_seen INTEGER NOT NULL,
  invalid_count INTEGER NOT NULL DEFAULT 0,
  banned INTEGER NOT NULL DEFAULT 0,
  payout TEXT,               -- armored OpenPGP, encrypted in the browser
  payout_received_at INTEGER
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,       -- ZB-XXXXXX
  github_id INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  component TEXT NOT NULL,
  severity TEXT NOT NULL,    -- as the reporter claims it
  tag TEXT NOT NULL,
  ran INTEGER NOT NULL,
  sha256 TEXT NOT NULL,      -- of the armored message
  size INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  note TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL      -- armored OpenPGP, encrypted in the browser
);

CREATE INDEX IF NOT EXISTS reports_by_account ON reports (github_id, received_at);

-- Season 1 rewards: one row per one-time claim code, which only its winner
-- received. The code itself is never stored, only its SHA-256.
CREATE TABLE IF NOT EXISTS claims (
  code_sha256 TEXT PRIMARY KEY,
  ref TEXT NOT NULL,         -- the Season 1 report it pays
  amount TEXT NOT NULL,      -- ZOKA, as agreed
  payout TEXT,               -- armored OpenPGP, encrypted in the browser
  claimed_at INTEGER
);
