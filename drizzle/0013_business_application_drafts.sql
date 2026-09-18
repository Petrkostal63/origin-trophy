CREATE TABLE `business_application_drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`legal_name` text,
	`display_name` text,
	`domain` text,
	`work_email` text,
	`country` text,
	`sector` text,
	`website` text,
	`summary` text,
	`attested_at` integer,
	`attestation_version` text,
	`work_email_state` text DEFAULT 'unverified' NOT NULL,
	`work_email_verified_at` integer,
	`manual_review_reason` text,
	`claim_generation_id` text NOT NULL,
	`claim_token_id` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_drafts_work_email_state" CHECK("business_application_drafts"."work_email_state" IN ('unverified','pending','verified','manual_review')),
	CONSTRAINT "business_drafts_verified" CHECK(("business_application_drafts"."work_email_state" = 'verified') = ("business_application_drafts"."work_email_verified_at" IS NOT NULL)),
	CONSTRAINT "business_drafts_work_email_domain" CHECK("business_application_drafts"."work_email" IS NULL OR ("business_application_drafts"."domain" IS NOT NULL AND "business_application_drafts"."work_email" LIKE '%@' || "business_application_drafts"."domain")),
	CONSTRAINT "business_drafts_verified_needs_email" CHECK("business_application_drafts"."work_email_state" = 'unverified' OR "business_application_drafts"."work_email" IS NOT NULL),
	CONSTRAINT "business_drafts_manual_reason" CHECK("business_application_drafts"."work_email_state" <> 'manual_review' OR "business_application_drafts"."manual_review_reason" IS NOT NULL),
	CONSTRAINT "business_drafts_attestation" CHECK(("business_application_drafts"."attested_at" IS NULL) = ("business_application_drafts"."attestation_version" IS NULL)),
	CONSTRAINT "business_drafts_claim_token" CHECK("business_application_drafts"."claim_token_id" IS NULL OR "business_application_drafts"."work_email_state" IN ('pending','verified')),
	CONSTRAINT "business_drafts_revision" CHECK("business_application_drafts"."revision" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_drafts_account` ON `business_application_drafts` (`account_id`);--> statement-breakpoint
CREATE TABLE `__new_auth_mail_outbox` (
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
	CONSTRAINT "auth_mail_outbox_purpose" CHECK("__new_auth_mail_outbox"."purpose" IN ('password_reset','email_verification','work_email_verification')),
	CONSTRAINT "auth_mail_outbox_state" CHECK("__new_auth_mail_outbox"."state" IN ('pending','delivered','failed','expired','cancelled')),
	CONSTRAINT "auth_mail_outbox_attempts" CHECK("__new_auth_mail_outbox"."attempts" >= 0),
	CONSTRAINT "auth_mail_outbox_delivered" CHECK("__new_auth_mail_outbox"."state" != 'delivered' OR "__new_auth_mail_outbox"."delivered_at" IS NOT NULL)
);
--> statement-breakpoint
INSERT INTO `__new_auth_mail_outbox`("id", "request_id", "purpose", "account_id", "token_id", "recipient_email", "delivery_key", "envelope_version", "envelope_key_id", "envelope_nonce", "envelope_ciphertext", "state", "attempts", "last_error_at", "delivered_at", "provider_message_id", "created_at", "updated_at") SELECT "id", "request_id", "purpose", "account_id", "token_id", "recipient_email", "delivery_key", "envelope_version", "envelope_key_id", "envelope_nonce", "envelope_ciphertext", "state", "attempts", "last_error_at", "delivered_at", "provider_message_id", "created_at", "updated_at" FROM `auth_mail_outbox`;--> statement-breakpoint
DROP TABLE `auth_mail_outbox`;--> statement-breakpoint
ALTER TABLE `__new_auth_mail_outbox` RENAME TO `auth_mail_outbox`;--> statement-breakpoint
CREATE UNIQUE INDEX `auth_mail_outbox_request` ON `auth_mail_outbox` (`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `auth_mail_outbox_delivery_key` ON `auth_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `auth_mail_outbox_pending` ON `auth_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE TABLE `__new_auth_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`account_id` text NOT NULL,
	`purpose` text NOT NULL,
	`request_id` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "auth_tokens_purpose" CHECK("__new_auth_tokens"."purpose" IN ('email_verification','password_reset','work_email_verification')),
	CONSTRAINT "auth_tokens_window" CHECK("__new_auth_tokens"."expires_at" > "__new_auth_tokens"."created_at")
);
--> statement-breakpoint
INSERT INTO `__new_auth_tokens`("id", "token_hash", "account_id", "purpose", "request_id", "created_at", "expires_at", "consumed_at") SELECT "id", "token_hash", "account_id", "purpose", "request_id", "created_at", "expires_at", "consumed_at" FROM `auth_tokens`;--> statement-breakpoint
DROP TABLE `auth_tokens`;--> statement-breakpoint
ALTER TABLE `__new_auth_tokens` RENAME TO `auth_tokens`;--> statement-breakpoint
CREATE UNIQUE INDEX `auth_tokens_token` ON `auth_tokens` (`token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `auth_tokens_request` ON `auth_tokens` (`request_id`);--> statement-breakpoint
CREATE INDEX `auth_tokens_account_purpose` ON `auth_tokens` (`account_id`,`purpose`,`consumed_at`);