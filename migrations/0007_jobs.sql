CREATE TABLE executive_jobs (
 owner TEXT NOT NULL, id INTEGER NOT NULL, objective TEXT NOT NULL, steps TEXT NOT NULL CHECK(json_valid(steps)),
 cursor INTEGER NOT NULL DEFAULT 0, results TEXT NOT NULL DEFAULT '[]',
 state TEXT NOT NULL CHECK(state IN ('pending','running','awaiting approval','completed','partially completed','failed','cancelled')),
 token TEXT, lease_until INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
 expires INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '', PRIMARY KEY(owner,id)
);
CREATE INDEX executive_jobs_expiry ON executive_jobs(expires);
CREATE TABLE action_approvals (
 owner TEXT NOT NULL, job INTEGER NOT NULL, step INTEGER NOT NULL, payload TEXT NOT NULL,
 hash TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL, used INTEGER,
 PRIMARY KEY(owner,job,step)
);
