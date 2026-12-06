CREATE TABLE voice_preferences (
  owner TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK(mode IN ('text','both','spoken'))
);
CREATE TABLE voice_attempts (
  owner TEXT NOT NULL,
  update_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('listen','speak')),
  units INTEGER NOT NULL,
  day TEXT NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY(owner,update_id,kind)
);
CREATE INDEX voice_day ON voice_attempts(day);
