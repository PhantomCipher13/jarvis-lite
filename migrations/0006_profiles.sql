ALTER TABLE memories ADD COLUMN profile_field TEXT;
UPDATE memories SET profile_field='profile' WHERE upper(trim(text))='OWNER PROFILE' OR upper(trim(text)) LIKE 'OWNER PROFILE:%' OR upper(trim(text)) LIKE 'OWNER PROFILE'||char(10)||'%';
CREATE INDEX memory_profile ON memories(owner,profile_field,updated_at);
CREATE TABLE import_previews(owner TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at INTEGER NOT NULL);
