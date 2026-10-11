-- Launch waitlist and launch milestones.
--
-- Numbered 0033: main ends at 0032 (top-up cap exceptions), so this is the next free number.
--
-- `waitlist_signups` is one row per normalized address, which is what makes a
-- repeated sign-up idempotent. The row records the consent that was given: the
-- moment, the version of the consent text that was shown, and the locale it was
-- shown in. `status` only reaches 'confirmed' through the double opt-in link.
--
-- The `pending_*` columns hold the consent a stranger's re-request of an
-- unsubscribed address asked for. The stored consent fields stay as they were
-- until the address confirms again, and only then are the pending values applied.
--
-- `unsubscribe_token` is a stable, random capability that can do exactly one
-- thing: unsubscribe its own row. It is stored as is, unlike the confirmation
-- secret, because every later message to the address has to carry the same link
-- and a hash cannot be turned back into one.
--
-- `waitlist_mail_outbox` mirrors the other outboxes: the confirmation link is
-- sealed (never plaintext in the database) and the delivery key is unique per
-- request generation, so a retry repeats the same message.
--
-- `launch_milestones` keeps when each milestone was first reached, once.
CREATE TABLE `waitlist_signups` (
	`id` text PRIMARY KEY NOT NULL,
	`email_normalized` text NOT NULL,
	`email` text NOT NULL,
	`kind` text NOT NULL,
	`company_name` text,
	`locale` text DEFAULT 'en' NOT NULL,
	`consent_text_version` text NOT NULL,
	`consented_at` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`confirm_requested_at` integer NOT NULL,
	`confirm_projected_at` integer,
	`confirm_token_hash` text,
	`confirm_expires_at` integer,
	`confirmed_at` integer,
	`unsubscribe_token` text NOT NULL,
	`unsubscribed_at` integer,
	`pending_kind` text,
	`pending_company_name` text,
	`pending_locale` text,
	`pending_consent_text_version` text,
	`pending_consented_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "waitlist_signups_kind" CHECK("waitlist_signups"."kind" IN ('company','individual')),
	CONSTRAINT "waitlist_signups_status" CHECK("waitlist_signups"."status" IN ('pending','confirmed','unsubscribed')),
	CONSTRAINT "waitlist_signups_locale" CHECK("waitlist_signups"."locale" IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl')),
	CONSTRAINT "waitlist_signups_company_name" CHECK("waitlist_signups"."company_name" IS NULL OR ("waitlist_signups"."kind" = 'company' AND length("waitlist_signups"."company_name") BETWEEN 1 AND 120)),
	CONSTRAINT "waitlist_signups_normalized" CHECK("waitlist_signups"."email_normalized" = lower("waitlist_signups"."email_normalized") AND length("waitlist_signups"."email_normalized") BETWEEN 3 AND 254),
	CONSTRAINT "waitlist_signups_confirmed" CHECK("waitlist_signups"."status" != 'confirmed' OR "waitlist_signups"."confirmed_at" IS NOT NULL),
	CONSTRAINT "waitlist_signups_unsubscribed" CHECK("waitlist_signups"."status" != 'unsubscribed' OR "waitlist_signups"."unsubscribed_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_signups_email` ON `waitlist_signups` (`email_normalized`);--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_signups_unsubscribe_token` ON `waitlist_signups` (`unsubscribe_token`);--> statement-breakpoint
CREATE INDEX `waitlist_signups_confirmed_at` ON `waitlist_signups` (`confirmed_at`);--> statement-breakpoint
CREATE INDEX `waitlist_signups_pending` ON `waitlist_signups` (`status`,`confirm_requested_at`);--> statement-breakpoint
CREATE TABLE `waitlist_mail_outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`signup_id` text NOT NULL REFERENCES `waitlist_signups`(`id`),
	`requested_at` integer NOT NULL,
	`purpose` text NOT NULL,
	`recipient_email` text NOT NULL,
	`locale` text DEFAULT 'en' NOT NULL,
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
	`template_version` text,
	`delivery_status` text,
	`delivery_status_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "waitlist_mail_outbox_purpose" CHECK("waitlist_mail_outbox"."purpose" IN ('newsletter_confirmation')),
	CONSTRAINT "waitlist_mail_outbox_state" CHECK("waitlist_mail_outbox"."state" IN ('pending','delivered','failed','cancelled','expired')),
	CONSTRAINT "waitlist_mail_outbox_attempts" CHECK("waitlist_mail_outbox"."attempts" >= 0),
	CONSTRAINT "waitlist_mail_outbox_delivered" CHECK("waitlist_mail_outbox"."state" != 'delivered' OR "waitlist_mail_outbox"."delivered_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_mail_outbox_delivery_key` ON `waitlist_mail_outbox` (`delivery_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_mail_outbox_generation` ON `waitlist_mail_outbox` (`signup_id`,`requested_at`);--> statement-breakpoint
CREATE INDEX `waitlist_mail_outbox_pending` ON `waitlist_mail_outbox` (`state`,`created_at`);--> statement-breakpoint
CREATE INDEX `waitlist_mail_outbox_provider_message` ON `waitlist_mail_outbox` (`provider_message_id`);--> statement-breakpoint
CREATE TABLE `launch_milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`threshold` integer NOT NULL,
	`reached_at` integer NOT NULL,
	`reached_count` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`recorded_by` text REFERENCES `accounts`(`id`),
	CONSTRAINT "launch_milestones_kind" CHECK("launch_milestones"."kind" IN ('founding_ten_full','companies','price_change','waitlist')),
	CONSTRAINT "launch_milestones_threshold" CHECK("launch_milestones"."threshold" > 0),
	CONSTRAINT "launch_milestones_count" CHECK("launch_milestones"."reached_count" >= "launch_milestones"."threshold")
);
