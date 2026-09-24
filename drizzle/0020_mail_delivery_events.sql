CREATE TABLE `mail_suppressions` (
	`email` text PRIMARY KEY NOT NULL,
	`reason` text NOT NULL,
	`source_event_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "mail_suppressions_reason" CHECK("mail_suppressions"."reason" IN ('bounced','suppressed','complained'))
);
--> statement-breakpoint
CREATE TABLE `mail_webhook_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`event_type` text NOT NULL,
	`provider_message_id` text,
	`outbox_id` text,
	`occurred_at` integer,
	`received_at` integer NOT NULL,
	`details_json` text,
	CONSTRAINT "mail_webhook_events_provider" CHECK("mail_webhook_events"."provider" IN ('resend'))
);
--> statement-breakpoint
CREATE INDEX `mail_webhook_events_message` ON `mail_webhook_events` (`provider_message_id`);--> statement-breakpoint
ALTER TABLE `auth_mail_outbox` ADD `delivery_status` text;--> statement-breakpoint
ALTER TABLE `auth_mail_outbox` ADD `delivery_status_at` integer;--> statement-breakpoint
CREATE INDEX `auth_mail_outbox_provider_message` ON `auth_mail_outbox` (`provider_message_id`);