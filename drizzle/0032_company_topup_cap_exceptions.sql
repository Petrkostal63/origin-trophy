-- A time-limited exception to the daily cap on SUCCESSFUL top-ups (founder
-- decision, issue #6, 2026-10-05: 3 per company per rolling day, protection
-- against card testing; an operator may raise it after talking with the company).
-- The effective cap is max(3, cap of any exception active at that instant); an
-- exception is active while starts_at <= now < ends_at. Granted only by an
-- operator, with a note, for at most 7 days and at most 20 top-ups a day; the
-- audit row is written in the same batch. Never updated or deleted: an exception
-- ends by expiring.
CREATE TABLE `company_topup_cap_exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`cap` integer NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`granted_by` text NOT NULL,
	`note` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`granted_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "topup_cap_exc_cap" CHECK(`cap` BETWEEN 4 AND 20),
	CONSTRAINT "topup_cap_exc_window" CHECK(`ends_at` > `starts_at` AND `ends_at` - `starts_at` <= 604800000),
	CONSTRAINT "topup_cap_exc_note" CHECK(length(`note`) BETWEEN 1 AND 2000)
);
--> statement-breakpoint
CREATE INDEX `topup_cap_exc_company` ON `company_topup_cap_exceptions` (`company_id`,`ends_at`);
