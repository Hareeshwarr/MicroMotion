ALTER TABLE records ADD COLUMN owner TEXT;
--> statement-breakpoint
CREATE INDEX records_by_owner ON records(owner,created);
