CREATE TABLE `account_notification_preferences` (
	`account_id` text NOT NULL,
	`category` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`account_id`, `category`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_notification_category" CHECK("account_notification_preferences"."category" IN ('security','account','payment','ranking','support','payout_reminders')),
	CONSTRAINT "account_notification_state" CHECK("account_notification_preferences"."state" IN ('enabled','disabled')),
	CONSTRAINT "account_notification_mandatory" CHECK("account_notification_preferences"."state" = 'enabled' OR "account_notification_preferences"."category" IN ('ranking','support','payout_reminders'))
);
--> statement-breakpoint
ALTER TABLE `accounts` ADD `lifecycle_state` text CONSTRAINT "accounts_lifecycle_state" CHECK(`lifecycle_state` IN ('active','self_deactivated','deletion_requested','suspended','deletion_completed')) CONSTRAINT "accounts_lifecycle_enforcement" CHECK(`lifecycle_state` = 'active' OR `disabled_at` IS NOT NULL) DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `accounts` ADD `deletion_requested_at` integer CONSTRAINT "accounts_deletion_request" CHECK(`lifecycle_state` <> 'deletion_requested' OR `deletion_requested_at` IS NOT NULL) CONSTRAINT "accounts_deletion_scope" CHECK(`deletion_requested_at` IS NULL OR `lifecycle_state` IN ('deletion_requested','deletion_completed'));--> statement-breakpoint
ALTER TABLE `accounts` ADD `lifecycle_transition_id` text;--> statement-breakpoint
UPDATE `accounts` SET `lifecycle_state` = 'suspended' WHERE `disabled_at` IS NOT NULL;
