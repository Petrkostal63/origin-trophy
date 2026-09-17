ALTER TABLE `password_reset_outbox` RENAME TO `password_reset_outbox_legacy`;--> statement-breakpoint
CREATE TABLE `auth_mail_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`purpose` text NOT NULL,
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
	CONSTRAINT "auth_mail_outbox_purpose" CHECK("auth_mail_outbox"."purpose" IN ('password_reset','email_verification')),
	CONSTRAINT "auth_mail_outbox_state" CHECK("auth_mail_outbox"."state" IN ('pending','delivered','failed','expired','cancelled')),
	CONSTRAINT "auth_mail_outbox_attempts" CHECK("auth_mail_outbox"."attempts" >= 0),
	CONSTRAINT "auth_mail_outbox_delivered" CHECK("auth_mail_outbox"."state" != 'delivered' OR "auth_mail_outbox"."delivered_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `auth_mail_outbox_request` ON `auth_mail_outbox` (`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `auth_mail_outbox_delivery_key` ON `auth_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `auth_mail_outbox_pending` ON `auth_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
INSERT INTO `auth_mail_outbox`("id","request_id","purpose","account_id","token_id","recipient_email","delivery_key","envelope_version","envelope_key_id","envelope_nonce","envelope_ciphertext","state","attempts","last_error_at","delivered_at","provider_message_id","created_at","updated_at")
SELECT "id","request_id",'password_reset',"account_id","token_id","recipient_email","delivery_key","envelope_version","envelope_key_id","envelope_nonce","envelope_ciphertext","state","attempts","last_error_at","delivered_at","provider_message_id","created_at","updated_at" FROM `password_reset_outbox_legacy`;--> statement-breakpoint
DROP TABLE `password_reset_outbox_legacy`;