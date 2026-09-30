CREATE TABLE `account_mail_outbox` (
  `id` text PRIMARY KEY NOT NULL,
  `event_id` text NOT NULL,
  `account_id` text NOT NULL,
  `purpose` text NOT NULL,
  `recipient_email` text NOT NULL,
  `delivery_key` text NOT NULL,
  `locale` text DEFAULT 'en' NOT NULL,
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
  FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
  CONSTRAINT "account_mail_outbox_purpose" CHECK(`purpose` IN ('account_welcome')),
  CONSTRAINT "account_mail_outbox_state" CHECK(`state` IN ('pending','delivered','failed','cancelled')),
  CONSTRAINT "account_mail_outbox_attempts" CHECK(`attempts` >= 0),
  CONSTRAINT "account_mail_outbox_locale" CHECK(`locale` IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')),
  CONSTRAINT "account_mail_outbox_delivered" CHECK(`state` != 'delivered' OR `delivered_at` IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `account_mail_outbox_event` ON `account_mail_outbox` (`event_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `account_mail_outbox_delivery_key` ON `account_mail_outbox` (`delivery_key`);
--> statement-breakpoint
CREATE UNIQUE INDEX `account_mail_outbox_account_purpose` ON `account_mail_outbox` (`account_id`,`purpose`);
--> statement-breakpoint
CREATE INDEX `account_mail_outbox_pending` ON `account_mail_outbox` (`state`,`created_at`);
--> statement-breakpoint
CREATE INDEX `account_mail_outbox_provider_message` ON `account_mail_outbox` (`provider_message_id`);
