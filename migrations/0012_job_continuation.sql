ALTER TABLE executive_jobs ADD COLUMN needs_tool TEXT;
ALTER TABLE executive_jobs ADD COLUMN prepared_public TEXT;
ALTER TABLE executive_jobs ADD COLUMN searches_reserved INTEGER NOT NULL DEFAULT 0;
