CREATE TABLE optical_projects (
 id TEXT PRIMARY KEY NOT NULL,
 owner TEXT NOT NULL,
 title TEXT NOT NULL,
 snapshot TEXT NOT NULL,
 notes TEXT NOT NULL,
 invite TEXT,
 revision INTEGER NOT NULL DEFAULT 1,
 created TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX optical_by_owner ON optical_projects(owner,created);
