ALTER TABLE schedule_runs ADD COLUMN prepared_text TEXT;
ALTER TABLE schedule_runs ADD COLUMN work_result TEXT NOT NULL DEFAULT '';
