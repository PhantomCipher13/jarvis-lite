ALTER TABLE owner_settings ADD COLUMN retention_days INTEGER NOT NULL DEFAULT 7 CHECK(retention_days BETWEEN 1 AND 7);
ALTER TABLE deliveries ADD COLUMN format_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE pending_plans (
  owner TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX pending_expiry ON pending_plans(expires_at);
