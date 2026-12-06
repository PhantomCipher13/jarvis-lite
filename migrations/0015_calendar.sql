CREATE TABLE calendar_sessions (
  owner TEXT PRIMARY KEY,
  state TEXT NOT NULL UNIQUE,
  expires INTEGER NOT NULL,
  verifier TEXT NOT NULL,
  proof TEXT,
  code TEXT,
  claimed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE calendar_grants (
  owner TEXT PRIMARY KEY,
  envelope TEXT NOT NULL
);
CREATE TABLE calendar_usage (
  owner TEXT NOT NULL, day TEXT NOT NULL DEFAULT CURRENT_DATE, update_id INTEGER NOT NULL,
  slot INTEGER NOT NULL, PRIMARY KEY(owner,update_id,slot)
);
