-- Applies after 0001 and can be added to populated databases without changing prior records.
CREATE TABLE research_cache (
  owner TEXT NOT NULL,
  query_hash TEXT NOT NULL,
  report TEXT NOT NULL CHECK (length(report) BETWEEN 1 AND 6000),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + 86400),
  PRIMARY KEY (owner, query_hash)
);
CREATE INDEX research_cache_expiry ON research_cache(expires_at);
