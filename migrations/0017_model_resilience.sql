ALTER TABLE provider_usage ADD COLUMN provider TEXT;
ALTER TABLE provider_usage ADD COLUMN units INTEGER NOT NULL DEFAULT 0;
ALTER TABLE provider_usage ADD COLUMN outcome TEXT;
ALTER TABLE provider_usage ADD COLUMN elapsed_ms INTEGER;
CREATE INDEX provider_account_day ON provider_usage(provider,created_at);
CREATE TABLE inference_consent(owner TEXT PRIMARY KEY);
CREATE TABLE model_health(
  provider TEXT PRIMARY KEY,
  cooldown_until INTEGER NOT NULL DEFAULT 0,
  probe_until INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0
);
