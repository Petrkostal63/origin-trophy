CREATE TABLE `email_delivery_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`provider_event_id` text NOT NULL,
	`provider_message_id` text NOT NULL,
	`kind` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`received_at` integer NOT NULL,
	`payload_hash` text NOT NULL,
	CONSTRAINT "email_delivery_kind" CHECK("email_delivery_events"."kind" IN ('delivered','bounced','complained'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_delivery_provider_event` ON `email_delivery_events` (`provider`,`provider_event_id`);--> statement-breakpoint
CREATE INDEX `email_delivery_message` ON `email_delivery_events` (`provider`,`provider_message_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `email_suppressions` (
	`email` text PRIMARY KEY NOT NULL,
	`reason` text NOT NULL,
	`provider` text NOT NULL,
	`provider_event_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "email_suppressions_reason" CHECK("email_suppressions"."reason" IN ('bounced','complained','manual'))
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`deduplication_key` text NOT NULL,
	`kind` text NOT NULL,
	`template_key` text DEFAULT 'legacy' NOT NULL,
	`template_version` integer DEFAULT 1 NOT NULL,
	`recipient_account_id` text,
	`recipient_email` text DEFAULT '' NOT NULL,
	`related_type` text,
	`related_id` text,
	`payload_json` text NOT NULL,
	`provider` text,
	`provider_message_id` text,
	`state` text DEFAULT 'pending' NOT NULL,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`next_attempt_at` integer DEFAULT 0 NOT NULL,
	`lease_token` text,
	`leased_until` integer,
	`last_error_category` text,
	`created_at` integer NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`recipient_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "outbox_template_version" CHECK("__new_outbox"."template_version" > 0),
	CONSTRAINT "outbox_state" CHECK("__new_outbox"."state" IN ('pending','leased','accepted','captured','delivered','retry','failed','bounced','complained','suppressed')),
	CONSTRAINT "outbox_retry_count" CHECK("__new_outbox"."retry_count" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_outbox`("id", "deduplication_key", "kind", "template_key", "template_version", "recipient_account_id", "recipient_email", "related_type", "related_id", "payload_json", "provider", "provider_message_id", "state", "retry_count", "next_attempt_at", "lease_token", "leased_until", "last_error_category", "created_at", "updated_at")
SELECT "id", "deduplication_key", "kind", 'legacy', 1, NULL, '', NULL, NULL, "payload_json", NULL, NULL, "state", 0, 0, NULL, NULL, NULL, "created_at", "created_at" FROM `outbox`;--> statement-breakpoint
DROP TABLE `outbox`;--> statement-breakpoint
ALTER TABLE `__new_outbox` RENAME TO `outbox`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `outbox_deduplication` ON `outbox` (`deduplication_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `outbox_provider_message` ON `outbox` (`provider`,`provider_message_id`);--> statement-breakpoint
CREATE INDEX `outbox_dispatch` ON `outbox` (`state`,`next_attempt_at`);
