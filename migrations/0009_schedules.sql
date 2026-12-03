CREATE TABLE notification_settings(
 owner TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),
 quiet_start INTEGER NOT NULL DEFAULT 0, quiet_end INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE schedules(
 id INTEGER PRIMARY KEY, owner TEXT NOT NULL, workflow TEXT NOT NULL, input TEXT NOT NULL,
 timezone TEXT NOT NULL, recurrence TEXT NOT NULL CHECK(recurrence IN('once','daily','weekly')),
 anchor INTEGER NOT NULL, next_at INTEGER NOT NULL, check_at INTEGER NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1, cancelled INTEGER NOT NULL DEFAULT 0,
 last_result TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE INDEX schedule_due ON schedules(check_at,id) WHERE enabled=1 AND cancelled=0;
CREATE INDEX schedule_owner ON schedules(owner,id);
CREATE TABLE schedule_runs(
 id INTEGER PRIMARY KEY, schedule INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
 owner TEXT NOT NULL, due INTEGER NOT NULL, state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
 token TEXT, lease_until INTEGER NOT NULL DEFAULT 0, started INTEGER NOT NULL,
 UNIQUE(schedule,due)
);
CREATE INDEX run_budget ON schedule_runs(owner,started);
CREATE INDEX run_retention ON schedule_runs(started);
