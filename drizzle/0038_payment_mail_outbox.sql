-- Payment and support mail (P0.4): one row per committed payment state that
-- mails, projected from payment_events. (event_id, purpose) is unique, so
-- projecting twice never mails twice. Nothing secret is stored.
CREATE TABLE `payment_mail_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`order_id` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`mode` text NOT NULL,
	`purpose` text NOT NULL,
	`recipient_email` text NOT NULL,
	`company_name` text NOT NULL,
	`amount_text` text NOT NULL,
	`delivery_key` text NOT NULL,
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
	`locale` text DEFAULT 'en' NOT NULL,
	CONSTRAINT "payment_mail_outbox_mode" CHECK("payment_mail_outbox"."mode" IN ('test','live')),
	CONSTRAINT "payment_mail_outbox_purpose" CHECK("payment_mail_outbox"."purpose" IN ('payment_confirmed','support_topup_confirmed','payment_refunded')),
	CONSTRAINT "payment_mail_outbox_state" CHECK("payment_mail_outbox"."state" IN ('pending','delivered','failed','cancelled')),
	CONSTRAINT "payment_mail_outbox_attempts" CHECK("payment_mail_outbox"."attempts" >= 0),
	CONSTRAINT "payment_mail_outbox_delivered" CHECK("payment_mail_outbox"."state" != 'delivered' OR "payment_mail_outbox"."delivered_at" IS NOT NULL),
	CONSTRAINT "payment_mail_outbox_locale" CHECK("payment_mail_outbox"."locale" IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_mail_outbox_event` ON `payment_mail_outbox` (`event_id`,`purpose`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_mail_outbox_delivery_key` ON `payment_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE INDEX `payment_mail_outbox_pending` ON `payment_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `payment_mail_outbox_provider_message` ON `payment_mail_outbox` (`provider_message_id`);
