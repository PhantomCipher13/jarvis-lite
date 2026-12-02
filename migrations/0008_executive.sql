CREATE TABLE executive_goals(owner TEXT NOT NULL,id INTEGER NOT NULL,target_date TEXT NOT NULL DEFAULT '',PRIMARY KEY(owner,id),FOREIGN KEY(owner,id) REFERENCES memories(owner,id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED);
CREATE TABLE milestones(owner TEXT NOT NULL,id INTEGER NOT NULL,goal INTEGER NOT NULL,title TEXT NOT NULL,target INTEGER NOT NULL CHECK(target>0),progress INTEGER NOT NULL DEFAULT 0 CHECK(progress>=0 AND progress<=target),PRIMARY KEY(owner,id),FOREIGN KEY(owner,goal) REFERENCES executive_goals(owner,id) ON DELETE CASCADE);
CREATE TABLE executive_tasks(
 owner TEXT NOT NULL,id INTEGER NOT NULL,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',project TEXT NOT NULL DEFAULT '',
 priority TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('open','done','cancelled')),due TEXT NOT NULL DEFAULT '',
 minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 1440),dependencies TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(dependencies)),
 milestone INTEGER,created INTEGER NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(owner,id)
);
CREATE INDEX task_status ON executive_tasks(owner,status,due);
CREATE TABLE planner_settings(owner TEXT PRIMARY KEY, timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',buffer INTEGER NOT NULL DEFAULT 15);
CREATE TABLE commitments(owner TEXT NOT NULL,id INTEGER NOT NULL,day TEXT NOT NULL,start INTEGER NOT NULL,finish INTEGER NOT NULL,title TEXT NOT NULL,PRIMARY KEY(owner,id));
CREATE INDEX commitments_day ON commitments(owner,day);
CREATE TABLE day_plans(owner TEXT PRIMARY KEY,day TEXT NOT NULL,availability TEXT NOT NULL,summary TEXT NOT NULL);
CREATE TABLE task_reminders(owner TEXT NOT NULL,task INTEGER NOT NULL,due_at INTEGER NOT NULL,timezone TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('pending','paused','cancelled','sent')),idempotency_key TEXT NOT NULL UNIQUE,PRIMARY KEY(owner,task),FOREIGN KEY(owner,task) REFERENCES executive_tasks(owner,id) ON DELETE CASCADE);
CREATE INDEX reminders_due ON task_reminders(state,due_at);
