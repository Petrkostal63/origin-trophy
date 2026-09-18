CREATE TABLE `application_change_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`application_id` text NOT NULL,
	`company_id` text NOT NULL,
	`reviewer_id` text NOT NULL,
	`notes` text NOT NULL,
	`requested_at` integer NOT NULL,
	`requested_revision` integer NOT NULL,
	`resolved_at` integer,
	`resolved_revision` integer,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewer_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "change_requests_notes" CHECK(length(trim("application_change_requests"."notes")) >= 20 AND length("application_change_requests"."notes") <= 2000),
	CONSTRAINT "change_requests_resolution" CHECK(("application_change_requests"."resolved_at" IS NULL) = ("application_change_requests"."resolved_revision" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `change_requests_application` ON `application_change_requests` (`application_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `change_requests_outstanding` ON `application_change_requests` (`application_id`) WHERE "application_change_requests"."resolved_at" IS NULL;