CREATE TABLE `regular_courses_sync` (
	`id` integer PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`etag` text NOT NULL,
	`source_updated_at` text NOT NULL,
	`checked_at` text NOT NULL,
	`school_ok_at` text NOT NULL,
	`skipped` integer NOT NULL,
	`error` text NOT NULL
);
