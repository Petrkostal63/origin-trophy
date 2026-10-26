-- Listing notice (independent review of #158): after an automatic approval on
-- the domain basis, the company's own domain is told once that the company was
-- listed and how to have it removed (lib/email/listing-notice.ts). One row per
-- company, ever.
CREATE TABLE `listing_notice_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`application_id` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`domain` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error_at` integer,
	`delivered_at` integer,
	`provider_message_id` text,
	`delivery_status` text,
	`delivery_status_at` integer,
	`event_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "listing_notice_state" CHECK(`state` IN ('pending','delivered','failed','cancelled')),
	CONSTRAINT "listing_notice_attempts" CHECK(`attempts` >= 0),
	CONSTRAINT "listing_notice_delivered" CHECK(`state` != 'delivered' OR `delivered_at` IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `listing_notice_company` ON `listing_notice_outbox` (`company_id`);--> statement-breakpoint
CREATE INDEX `listing_notice_pending` ON `listing_notice_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `listing_notice_provider_message` ON `listing_notice_outbox` (`provider_message_id`);
