CREATE TABLE `auth_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`account_id` text NOT NULL,
	`purpose` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "auth_tokens_purpose" CHECK("auth_tokens"."purpose" IN ('email_verification','password_reset')),
	CONSTRAINT "auth_tokens_window" CHECK("auth_tokens"."expires_at" > "auth_tokens"."created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `auth_tokens_token` ON `auth_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `auth_tokens_account_purpose` ON `auth_tokens` (`account_id`,`purpose`,`consumed_at`);--> statement-breakpoint
ALTER TABLE `accounts` ADD `email_verified_at` integer;