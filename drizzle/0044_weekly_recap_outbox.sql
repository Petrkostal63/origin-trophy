-- Weekly recap to company members (lib/email/weekly-recap.ts): one row per
-- (ISO week, company, member), so a week is never mailed twice.
CREATE TABLE `weekly_recap_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`week` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`rank` integer NOT NULL,
	`previous_rank` integer,
	`clicks` integer DEFAULT 0 NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error_at` integer,
	`delivered_at` integer,
	`provider_message_id` text,
	`delivery_status` text,
	`delivery_status_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "weekly_recap_week" CHECK(length(`week`) = 8),
	CONSTRAINT "weekly_recap_state" CHECK(`state` IN ('pending','delivered','failed','cancelled')),
	CONSTRAINT "weekly_recap_attempts" CHECK(`attempts` >= 0),
	CONSTRAINT "weekly_recap_delivered" CHECK(`state` != 'delivered' OR `delivered_at` IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_recap_member_week` ON `weekly_recap_outbox` (`week`,`company_id`,`account_id`);--> statement-breakpoint
CREATE INDEX `weekly_recap_pending` ON `weekly_recap_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `weekly_recap_provider_message` ON `weekly_recap_outbox` (`provider_message_id`);
