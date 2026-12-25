CREATE TABLE records (
 id TEXT PRIMARY KEY NOT NULL,
 kind TEXT NOT NULL,
 title TEXT NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 created TEXT NOT NULL,
 payload TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX records_by_kind ON records(kind,created);
