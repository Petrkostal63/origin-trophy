CREATE TABLE `email_consents` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text,
	`email` text NOT NULL,
	`purpose` text NOT NULL,
	`status` text NOT NULL,
	`policy_version` text NOT NULL,
	`source` text NOT NULL,
	`granted_at` integer,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "email_consents_purpose" CHECK("email_consents"."purpose" IN ('transactional','newsletter')),
	CONSTRAINT "email_consents_status" CHECK("email_consents"."status" IN ('pending','granted','revoked')),
	CONSTRAINT "email_consents_timestamps" CHECK(("email_consents"."status" != 'granted' OR "email_consents"."granted_at" IS NOT NULL) AND ("email_consents"."status" != 'revoked' OR "email_consents"."revoked_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_consents_identity_purpose` ON `email_consents` (`email`,`purpose`);--> statement-breakpoint
CREATE INDEX `email_consents_account` ON `email_consents` (`account_id`);