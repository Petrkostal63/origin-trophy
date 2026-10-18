-- The automatic review runs in the mail Worker's minute-by-minute sweep
-- (lib/business/auto-review-sweep.ts) instead of after the submit response,
-- which Cloudflare cuts off after about 30 seconds. One row per application
-- claims a run, counts attempts (at most 3) and spaces retries.
CREATE TABLE `auto_review_runs` (
	`application_id` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`last_started_at` integer NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "auto_review_runs_attempts" CHECK(`attempts` BETWEEN 1 AND 10)
);
--> statement-breakpoint
-- Applications already waiting when the sweep arrives stay with a person: they
-- may have been looked at informally (independent review of #156, finding 3).
INSERT INTO `auto_review_runs`(`application_id`,`attempts`,`last_started_at`)
  SELECT `id`, 3, 0 FROM `applications` WHERE `state` = 'submitted';
