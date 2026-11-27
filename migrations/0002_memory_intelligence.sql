-- Rebuild the category check and preserve existing IDs and creation-time estimates.
ALTER TABLE memories RENAME TO memories_v1;
CREATE TABLE memories (
  owner TEXT NOT NULL,
  id INTEGER NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('preference','project','goal','decision','note','summary','reference','priority','constraint','obligation','task','idea','feedback','lesson')),
  text TEXT NOT NULL CHECK (length(text) > 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('legacy','owner','inference','journal','feedback')),
  confirmed INTEGER NOT NULL DEFAULT 1 CHECK (confirmed IN (0,1)),
  restricted INTEGER NOT NULL DEFAULT 0 CHECK (restricted IN (0,1)),
  share_provider TEXT,
  topic TEXT NOT NULL DEFAULT '',
  importance TEXT NOT NULL DEFAULT 'normal' CHECK (importance IN ('low','normal','high')),
  archive_after INTEGER,
  archived TEXT,
  details TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
  PRIMARY KEY (owner,id),
  CHECK (share_provider IS NULL OR (restricted = 0 AND archived IS NULL AND confirmed = 1))
);
INSERT INTO memories (owner,id,category,text,created_at,updated_at,source)
  SELECT owner,id,category,text,updated_at,updated_at,'legacy' FROM memories_v1;
DROP TABLE memories_v1;
CREATE INDEX memories_by_owner ON memories (owner, archived, updated_at DESC, id DESC);
CREATE INDEX memories_by_provider ON memories (owner, share_provider, archived);
CREATE INDEX memories_feedback_decision ON memories (owner, json_extract(details, '$.decision'), updated_at DESC)
  WHERE source = 'feedback' AND archived IS NULL;
CREATE INDEX memories_by_topic ON memories (owner, category, topic) WHERE archived IS NULL;
CREATE INDEX memories_duplicates ON memories (owner, category, lower(trim(text))) WHERE archived IS NULL;
CREATE INDEX memories_retention ON memories (archive_after) WHERE archive_after IS NOT NULL AND archived IS NULL;
