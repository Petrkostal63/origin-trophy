-- Statement of reasons (EU DSA Art. 17): when a reviewer hides a company
-- profile, or shows it again, the company's owners and admins are told why
-- and how to ask for reconsideration (lib/email/moderation-notice.ts). One row
-- per (audit event, member).
CREATE TABLE `moderation_notice_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`action` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`reason` text,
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
	CONSTRAINT "moderation_notice_action" CHECK(`action` IN ('hidden','restored')),
	CONSTRAINT "moderation_notice_state" CHECK(`state` IN ('pending','delivered','failed','cancelled')),
	CONSTRAINT "moderation_notice_attempts" CHECK(`attempts` >= 0),
	CONSTRAINT "moderation_notice_delivered" CHECK(`state` != 'delivered' OR `delivered_at` IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `moderation_notice_event` ON `moderation_notice_outbox` (`event_id`,`account_id`);--> statement-breakpoint
CREATE INDEX `moderation_notice_pending` ON `moderation_notice_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `moderation_notice_provider_message` ON `moderation_notice_outbox` (`provider_message_id`);
