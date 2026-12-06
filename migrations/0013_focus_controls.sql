ALTER TABLE notification_settings ADD COLUMN stopped INTEGER NOT NULL DEFAULT 0;
ALTER TABLE notification_settings ADD COLUMN daily_limit INTEGER NOT NULL DEFAULT 8 CHECK(daily_limit BETWEEN 0 AND 8);
ALTER TABLE schedule_runs ADD COLUMN dispatched_at INTEGER;
ALTER TABLE schedule_runs ADD COLUMN manual_retry INTEGER NOT NULL DEFAULT 0;
-- Legacy outcomes lack a send timestamp. Conservatively count ambiguous attempts at their recorded start.
UPDATE schedule_runs SET dispatched_at=started WHERE state IN ('sent','unknown','dispatching');
CREATE INDEX scheduled_dispatch_usage ON schedule_runs(owner,dispatched_at);
CREATE TABLE focus_settings(owner TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE focus_deferrals(owner TEXT NOT NULL,task INTEGER NOT NULL,day TEXT NOT NULL,PRIMARY KEY(owner,task,day));
CREATE INDEX focus_deferral_day ON focus_deferrals(day);
ALTER TABLE day_plans ADD COLUMN deferred_count INTEGER;
ALTER TABLE commitments ADD COLUMN missed INTEGER NOT NULL DEFAULT 0;
