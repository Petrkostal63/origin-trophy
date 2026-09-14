CREATE TABLE `platform_roles` (
	`account_id` text NOT NULL,
	`role` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`account_id`, `role`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "platform_role" CHECK("platform_roles"."role" IN ('reviewer','operator'))
);
--> statement-breakpoint
CREATE TABLE `webhook_inbox` (
	`provider_event_id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`object_id` text NOT NULL,
	`mode` text NOT NULL,
	`payload_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`received_at` integer NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	CONSTRAINT "inbox_mode" CHECK("webhook_inbox"."mode" IN ('test','live'))
);
--> statement-breakpoint
CREATE INDEX `inbox_pending` ON `webhook_inbox` (`state`,`received_at`);