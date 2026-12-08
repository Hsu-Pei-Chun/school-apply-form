CREATE TABLE `regular_courses` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`name_en` text DEFAULT '' NOT NULL,
	`teacher` text DEFAULT '' NOT NULL,
	`time` text DEFAULT '' NOT NULL,
	`imported_at` text NOT NULL,
	CONSTRAINT "regular_courses_code_len" CHECK(length("regular_courses"."code") = 15)
);
