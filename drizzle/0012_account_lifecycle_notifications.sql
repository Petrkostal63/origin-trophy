CREATE TABLE `account_notification_preferences` (
	`account_id` text NOT NULL,
	`category` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`account_id`, `category`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_notification_category" CHECK("account_notification_preferences"."category" IN ('security','account','payment','ranking','support')),
	CONSTRAINT "account_notification_state" CHECK("account_notification_preferences"."state" IN ('enabled','disabled')),
	CONSTRAINT "account_notification_mandatory" CHECK("account_notification_preferences"."state" = 'enabled' OR "account_notification_preferences"."category" IN ('ranking','support'))
);
--> statement-breakpoint
ALTER TABLE `accounts` ADD `lifecycle_state` text CONSTRAINT "accounts_lifecycle_state" CHECK(`lifecycle_state` IN ('active','deactivated','suspended')) CONSTRAINT "accounts_lifecycle_enforcement" CHECK(`lifecycle_state` = 'active' OR `disabled_at` IS NOT NULL) DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `accounts` ADD `deletion_requested_at` integer;--> statement-breakpoint
UPDATE `accounts` SET `lifecycle_state` = 'suspended' WHERE `disabled_at` IS NOT NULL;
