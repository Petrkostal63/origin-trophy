CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`email` text NOT NULL,
	`work_email_verified_at` integer,
	`disabled_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_provider_subject` ON `accounts` (`provider`,`subject`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_email` ON `accounts` (`email`);--> statement-breakpoint
CREATE TABLE `ad_campaigns` (
	`id` text PRIMARY KEY NOT NULL,
	`placement_id` text NOT NULL,
	`company_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`order_id` text,
	`destination` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	FOREIGN KEY (`placement_id`) REFERENCES `ad_placements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`asset_id`) REFERENCES `brand_assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `campaigns_placement_window` ON `ad_campaigns` (`placement_id`,`starts_at`,`ends_at`);--> statement-breakpoint
CREATE TABLE `ad_placements` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`surface` text NOT NULL,
	`price_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`active` integer DEFAULT false NOT NULL,
	`disclosure` text NOT NULL,
	CONSTRAINT "placements_window" CHECK("ad_placements"."ends_at">"ad_placements"."starts_at" AND "ad_placements"."price_minor">=0)
);
--> statement-breakpoint
CREATE TABLE `analytics_events` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`company_id` text,
	`campaign_id` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `analytics_name_time` ON `analytics_events` (`name`,`created_at`);--> statement-breakpoint
CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`applicant_id` text NOT NULL,
	`state` text DEFAULT 'draft' NOT NULL,
	`attested_at` integer,
	`terms_version` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`applicant_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "applications_state" CHECK("applications"."state" IN ('draft','submitted','under_review','accepted','rejected','changes_requested'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `applications_company` ON `applications` (`company_id`);--> statement-breakpoint
CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`target_id` text NOT NULL,
	`details_json` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_target` ON `audit_events` (`target_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `brand_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`storage_key` text NOT NULL,
	`mime_type` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`permission_version` text,
	`approved_by` text,
	`approved_at` integer,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "assets_approval" CHECK("brand_assets"."state" != 'approved' OR ("brand_assets"."permission_version" IS NOT NULL AND "brand_assets"."approved_by" IS NOT NULL AND "brand_assets"."approved_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `assets_company` ON `brand_assets` (`company_id`);--> statement-breakpoint
CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`legal_name` text NOT NULL,
	`registration_number` text NOT NULL,
	`domain` text NOT NULL,
	`country` text NOT NULL,
	`sector` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`verification` text DEFAULT 'pending' NOT NULL,
	`ranking_eligible` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "companies_verification" CHECK("companies"."verification" IN ('pending','verified','rejected','suspended'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `companies_slug` ON `companies` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `companies_domain` ON `companies` (`domain`);--> statement-breakpoint
CREATE TABLE `founding_entries` (
	`company_id` text NOT NULL,
	`campaign_id` text NOT NULL,
	`mode` text NOT NULL,
	`ordinal` integer NOT NULL,
	`confirmed_at` integer NOT NULL,
	`order_id` text NOT NULL,
	`founding_ten` integer NOT NULL,
	PRIMARY KEY(`company_id`, `campaign_id`, `mode`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "founding_positive" CHECK("founding_entries"."ordinal">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `founding_ordinal` ON `founding_entries` (`campaign_id`,`mode`,`ordinal`);--> statement-breakpoint
CREATE TABLE `memberships` (
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`role` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`company_id`, `account_id`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "memberships_role" CHECK("memberships"."role" IN ('owner','admin','viewer'))
);
--> statement-breakpoint
CREATE INDEX `memberships_account` ON `memberships` (`account_id`);--> statement-breakpoint
CREATE TABLE `outbox` (
	`id` text PRIMARY KEY NOT NULL,
	`deduplication_key` text NOT NULL,
	`kind` text NOT NULL,
	`payload_json` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `outbox_deduplication` ON `outbox` (`deduplication_key`);--> statement-breakpoint
CREATE TABLE `payment_events` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_event_id` text NOT NULL,
	`order_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`kind` text NOT NULL,
	`confirmed_minor` integer NOT NULL,
	`reversed_minor` integer NOT NULL,
	`occurred_at` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`payload_hash` text NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "events_kind" CHECK("payment_events"."kind" IN ('confirmed','refunded','disputed','reinstated')),
	CONSTRAINT "events_money" CHECK("payment_events"."confirmed_minor" >= 0 AND "payment_events"."reversed_minor" >= 0 AND "payment_events"."reversed_minor" <= "payment_events"."confirmed_minor")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `events_provider_id` ON `payment_events` (`provider_event_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `events_order_sequence` ON `payment_events` (`order_id`,`sequence`);--> statement-breakpoint
CREATE TABLE `payment_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`campaign_id` text NOT NULL,
	`mode` text NOT NULL,
	`kind` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`support_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`pricing_version_id` text NOT NULL,
	`pricing_tier_id` text NOT NULL,
	`provider_checkout_id` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pricing_version_id`) REFERENCES `pricing_versions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "orders_mode" CHECK("payment_orders"."mode" IN ('test','live')),
	CONSTRAINT "orders_kind" CHECK("payment_orders"."kind" IN ('entry','topup','advertising','games')),
	CONSTRAINT "orders_money" CHECK("payment_orders"."amount_minor" > 0 AND "payment_orders"."support_minor" >= 0 AND "payment_orders"."support_minor" <= "payment_orders"."amount_minor")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_checkout` ON `payment_orders` (`provider_checkout_id`);--> statement-breakpoint
CREATE INDEX `orders_company` ON `payment_orders` (`company_id`);--> statement-breakpoint
CREATE TABLE `pricing_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`campaign_id` text NOT NULL,
	`config_json` text NOT NULL,
	`active` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pricing_active_campaign` ON `pricing_versions` (`campaign_id`) WHERE "pricing_versions"."active" = 1;--> statement-breakpoint
CREATE TABLE `verification_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`provider_reference` text,
	`reviewer_id` text,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewer_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `verification_company` ON `verification_checks` (`company_id`);