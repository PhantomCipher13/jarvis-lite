CREATE TABLE owner_settings (
  owner TEXT PRIMARY KEY,
  history_enabled INTEGER NOT NULL CHECK (history_enabled IN (0, 1))
);

CREATE TABLE memories (
  owner TEXT NOT NULL,
  id INTEGER NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('preference', 'project', 'goal', 'decision', 'note', 'summary', 'reference')),
  text TEXT NOT NULL CHECK (length(text) > 0),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner, id)
);
CREATE INDEX memories_by_owner ON memories (owner, updated_at DESC, id DESC);

CREATE TABLE turns (
  owner TEXT NOT NULL,
  id INTEGER NOT NULL,
  user_text TEXT NOT NULL,
  assistant_text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (owner, id)
);
CREATE INDEX turns_by_owner ON turns (owner, created_at DESC, id DESC);
CREATE INDEX turns_expiry ON turns (created_at);

-- One row per authenticated update. Completed rows keep only delivery metadata.
CREATE TABLE deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner TEXT NOT NULL,
  update_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  admitted INTEGER NOT NULL CHECK (admitted IN (0, 1)),
  state TEXT NOT NULL DEFAULT 'work' CHECK (state IN ('work', 'send', 'done')),
  token TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  reply TEXT,
  cursor INTEGER NOT NULL DEFAULT 0,
  UNIQUE (owner, update_id)
);
CREATE INDEX deliveries_usage ON deliveries (owner, admitted, created_at);
CREATE INDEX deliveries_leases ON deliveries (owner, lease_until);
CREATE INDEX deliveries_expiry ON deliveries (created_at);
CREATE INDEX deliveries_pending ON deliveries (created_at) WHERE state <> 'done';
