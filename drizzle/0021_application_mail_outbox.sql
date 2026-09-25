CREATE TABLE `application_mail_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`application_id` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`purpose` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`notes` text,
	`delivery_key` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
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
	CONSTRAINT "application_mail_outbox_purpose" CHECK("application_mail_outbox"."purpose" IN ('application_received','application_changes_requested','application_approved','application_rejected')),
	CONSTRAINT "application_mail_outbox_state" CHECK("application_mail_outbox"."state" IN ('pending','delivered','failed','cancelled')),
	CONSTRAINT "application_mail_outbox_attempts" CHECK("application_mail_outbox"."attempts" >= 0),
	CONSTRAINT "application_mail_outbox_delivered" CHECK("application_mail_outbox"."state" != 'delivered' OR "application_mail_outbox"."delivered_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `application_mail_outbox_event` ON `application_mail_outbox` (`event_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `application_mail_outbox_delivery_key` ON `application_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `application_mail_outbox_pending` ON `application_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `application_mail_outbox_provider_message` ON `application_mail_outbox` (`provider_message_id`);--> statement-breakpoint
CREATE INDEX `audit_action_time` ON `audit_events` (`action`,`created_at`);