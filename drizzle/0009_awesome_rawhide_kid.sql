CREATE TABLE `password_reset_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`account_id` text NOT NULL,
	`token_id` text NOT NULL,
	`recipient_email` text NOT NULL,
	`delivery_key` text NOT NULL,
	`envelope_version` text NOT NULL,
	`envelope_key_id` text NOT NULL,
	`envelope_nonce` text NOT NULL,
	`envelope_ciphertext` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_error_at` integer,
	`delivered_at` integer,
	`provider_message_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "password_reset_outbox_state" CHECK("password_reset_outbox"."state" IN ('pending','delivered','failed','expired','cancelled')),
	CONSTRAINT "password_reset_outbox_attempts" CHECK("password_reset_outbox"."attempts" >= 0),
	CONSTRAINT "password_reset_outbox_delivered" CHECK("password_reset_outbox"."state" != 'delivered' OR "password_reset_outbox"."delivered_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_outbox_request` ON `password_reset_outbox` (`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_outbox_delivery_key` ON `password_reset_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `password_reset_outbox_pending` ON `password_reset_outbox` (`state`,`created_at`);