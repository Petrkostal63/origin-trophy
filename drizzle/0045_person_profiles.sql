-- People profiles (P0.3P, lib/people/profile.ts): one per account, kept apart
-- from company tables. The public name is the account's active reservation.
-- Nothing is public until a reviewer approves it; a well-known name needs
-- verification first. Every decision is in audit_events.
CREATE TABLE `person_profiles` (
	`account_id` text PRIMARY KEY NOT NULL,
	`reservation_id` text NOT NULL,
	`display_name` text NOT NULL,
	`country` text NOT NULL,
	`category` text NOT NULL,
	`adult_attested_at` integer NOT NULL,
	`self_attested_at` integer NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`review_reason` text,
	`reviewed_by` text,
	`reviewed_at` integer,
	`review_mutation_id` text,
	`approved_day` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reservation_id`) REFERENCES `person_name_reservations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "person_profiles_state" CHECK(`state` IN ('pending','approved','rejected','verification_required')),
	CONSTRAINT "person_profiles_country" CHECK(length(`country`) = 2),
	CONSTRAINT "person_profiles_category" CHECK(`category` IN ('creator','sport','music','art','business','science','other')),
	CONSTRAINT "person_profiles_approved" CHECK(`state` != 'approved' OR (`reviewed_by` IS NOT NULL AND `approved_day` IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `person_profiles_queue` ON `person_profiles` (`state`,`updated_at`);--> statement-breakpoint
CREATE INDEX `person_profiles_approved_day` ON `person_profiles` (`approved_day`);
--> statement-breakpoint
-- One person participant per account, so one person is one board row (review of #183, board finding 3).
CREATE UNIQUE INDEX `person_participants_owner` ON `person_participants` (`owner_account_id`) WHERE `owner_account_id` IS NOT NULL;
