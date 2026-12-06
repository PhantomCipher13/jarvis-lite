ALTER TABLE calendar_grants ADD COLUMN access_box TEXT;
ALTER TABLE calendar_grants ADD COLUMN access_until INTEGER NOT NULL DEFAULT 0;
