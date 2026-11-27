-- Reserve work before outbound I/O. Attempts count even after a timeout or crash.
CREATE TABLE provider_usage (
  owner TEXT NOT NULL,
  update_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('model','search')),
  output_tokens INTEGER NOT NULL CHECK(output_tokens >= 0)
);
CREATE INDEX usage_day ON provider_usage(owner, created_at, kind);
CREATE INDEX usage_update ON provider_usage(owner, update_id);
CREATE INDEX usage_expiry ON provider_usage(created_at);
