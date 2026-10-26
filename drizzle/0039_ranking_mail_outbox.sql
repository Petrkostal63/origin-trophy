-- Ranking movement mail (P0.4): one row per (rank event, member) projected
-- from participant_events (lib/email/ranking-mail.ts). (event_id, account_id)
-- is unique, so projecting twice never mails twice. A row that is not sent
-- because of the per-company rate limit, a disabled preference or a missing
-- position stays as state 'skipped' with its reason: the record of why.
CREATE TABLE `ranking_mail_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`universe_id` text NOT NULL,
	`participant_id` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`mode` text NOT NULL,
	`purpose` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`position` integer,
	`delivery_key` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`skip_reason` text,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error_at` integer,
	`delivered_at` integer,
	`provider_message_id` text,
	`template_version` text,
	`delivery_status` text,
	`delivery_status_at` integer,
	`event_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`locale` text DEFAULT 'en' NOT NULL,
	CONSTRAINT "ranking_mail_outbox_mode" CHECK("ranking_mail_outbox"."mode" IN ('test','live')),
	CONSTRAINT "ranking_mail_outbox_purpose" CHECK("ranking_mail_outbox"."purpose" IN ('ranking_overtaken','ranking_entered_top_three','ranking_new_number_one','ranking_left_top_three')),
	CONSTRAINT "ranking_mail_outbox_state" CHECK("ranking_mail_outbox"."state" IN ('pending','delivered','failed','cancelled','skipped')),
	CONSTRAINT "ranking_mail_outbox_skip" CHECK(("ranking_mail_outbox"."state" = 'skipped') = ("ranking_mail_outbox"."skip_reason" IS NOT NULL)),
	CONSTRAINT "ranking_mail_outbox_skip_reason" CHECK("ranking_mail_outbox"."skip_reason" IS NULL OR "ranking_mail_outbox"."skip_reason" IN ('rate_limited','preference_off','no_position')),
	CONSTRAINT "ranking_mail_outbox_sendable" CHECK("ranking_mail_outbox"."state" IN ('skipped','cancelled') OR "ranking_mail_outbox"."position" IS NOT NULL),
	CONSTRAINT "ranking_mail_outbox_attempts" CHECK("ranking_mail_outbox"."attempts" >= 0),
	CONSTRAINT "ranking_mail_outbox_delivered" CHECK("ranking_mail_outbox"."state" != 'delivered' OR "ranking_mail_outbox"."delivered_at" IS NOT NULL),
	CONSTRAINT "ranking_mail_outbox_locale" CHECK("ranking_mail_outbox"."locale" IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ranking_mail_outbox_event` ON `ranking_mail_outbox` (`event_id`,`account_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `ranking_mail_outbox_delivery_key` ON `ranking_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `ranking_mail_outbox_pending` ON `ranking_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `ranking_mail_outbox_recent` ON `ranking_mail_outbox` (`company_id`,`account_id`,`event_at`);--> statement-breakpoint
CREATE INDEX `ranking_mail_outbox_provider_message` ON `ranking_mail_outbox` (`provider_message_id`);
