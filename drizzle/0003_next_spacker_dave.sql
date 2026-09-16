CREATE TABLE `business_participants` (
	`participant_id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `business_participants_company` ON `business_participants` (`company_id`);--> statement-breakpoint
CREATE TABLE `commercial_ledger_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text NOT NULL,
	`support_id` text,
	`order_id` text,
	`payment_event_id` text,
	`participant_id` text,
	`category` text NOT NULL,
	`direction` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`effective_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`metadata_json` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`support_id`) REFERENCES `support_records`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`payment_event_id`) REFERENCES `payment_events`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "commercial_ledger_category" CHECK("commercial_ledger_entries"."category" IN ('gross_support','eligible_rank_credit','reward_liability','platform_revenue','processor_fee','reserve','refund','chargeback','advertising_revenue','games_revenue')),
	CONSTRAINT "commercial_ledger_direction" CHECK("commercial_ledger_entries"."direction" IN ('credit','debit')),
	CONSTRAINT "commercial_ledger_money" CHECK("commercial_ledger_entries"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `commercial_ledger_idempotency` ON `commercial_ledger_entries` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `commercial_ledger_support` ON `commercial_ledger_entries` (`support_id`,`effective_at`);--> statement-breakpoint
CREATE INDEX `commercial_ledger_participant` ON `commercial_ledger_entries` (`participant_id`,`category`,`effective_at`);--> statement-breakpoint
CREATE TABLE `feature_flags` (
	`key` text PRIMARY KEY NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`config_json` text DEFAULT '{}' NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `participant_events` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`universe_id` text,
	`kind` text NOT NULL,
	`deduplication_key` text NOT NULL,
	`payload_json` text DEFAULT '{}' NOT NULL,
	`occurred_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`universe_id`) REFERENCES `ranking_universes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "participant_events_kind" CHECK("participant_events"."kind" IN ('participant_created','participant_approved','founder_joined','support_created','support_confirmed','support_reversed','rank_changed','participant_overtaken','entered_top_10','left_top_10','entered_top_3','left_top_3','new_number_one','podium_changed','highest_rank_reached','share_created'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `participant_events_deduplication` ON `participant_events` (`deduplication_key`);--> statement-breakpoint
CREATE INDEX `participant_events_timeline` ON `participant_events` (`participant_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `participants` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`slug` text NOT NULL,
	`display_name` text NOT NULL,
	`country` text NOT NULL,
	`category` text NOT NULL,
	`lifecycle_state` text DEFAULT 'draft' NOT NULL,
	`publication_state` text DEFAULT 'private' NOT NULL,
	`verification_state` text DEFAULT 'pending' NOT NULL,
	`moderation_state` text DEFAULT 'clear' NOT NULL,
	`ranking_eligible` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "participants_type" CHECK("participants"."type" IN ('business','person')),
	CONSTRAINT "participants_lifecycle" CHECK("participants"."lifecycle_state" IN ('draft','active','suspended','retired')),
	CONSTRAINT "participants_publication" CHECK("participants"."publication_state" IN ('private','review','published')),
	CONSTRAINT "participants_verification" CHECK("participants"."verification_state" IN ('pending','verified','rejected','suspended')),
	CONSTRAINT "participants_moderation" CHECK("participants"."moderation_state" IN ('clear','review','blocked'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `participants_slug` ON `participants` (`slug`);--> statement-breakpoint
CREATE INDEX `participants_universe_state` ON `participants` (`type`,`publication_state`,`ranking_eligible`);--> statement-breakpoint
CREATE TABLE `person_participants` (
	`participant_id` text PRIMARY KEY NOT NULL,
	`owner_account_id` text,
	`representation_state` text DEFAULT 'unverified' NOT NULL,
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`owner_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "person_representation" CHECK("person_participants"."representation_state" IN ('unverified','self_verified','representative_verified','rejected'))
);
--> statement-breakpoint
CREATE TABLE `ranking_universes` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`participant_type` text NOT NULL,
	`campaign_id` text NOT NULL,
	`mode` text NOT NULL,
	`currency` text NOT NULL,
	`state` text DEFAULT 'draft' NOT NULL,
	`tie_break_rule` text DEFAULT 'earliest_attainment' NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "ranking_universes_type" CHECK("ranking_universes"."participant_type" IN ('business','person')),
	CONSTRAINT "ranking_universes_mode" CHECK("ranking_universes"."mode" IN ('test','live')),
	CONSTRAINT "ranking_universes_state" CHECK("ranking_universes"."state" IN ('draft','hidden','published','closed')),
	CONSTRAINT "ranking_universes_tie_break" CHECK("ranking_universes"."tie_break_rule" = 'earliest_attainment')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ranking_universes_key` ON `ranking_universes` (`key`);--> statement-breakpoint
CREATE UNIQUE INDEX `ranking_universes_scope` ON `ranking_universes` (`participant_type`,`campaign_id`,`mode`,`currency`);--> statement-breakpoint
CREATE TABLE `reward_policy_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`universe_id` text,
	`config_json` text NOT NULL,
	`active` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`universe_id`) REFERENCES `ranking_universes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reward_policy_active_universe` ON `reward_policy_versions` (`universe_id`) WHERE "reward_policy_versions"."active" = 1;--> statement-breakpoint
CREATE TABLE `support_records` (
	`id` text PRIMARY KEY NOT NULL,
	`universe_id` text NOT NULL,
	`recipient_participant_id` text NOT NULL,
	`supporter_account_id` text,
	`supporter_participant_id` text,
	`source` text NOT NULL,
	`order_id` text,
	`gross_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`universe_id`) REFERENCES `ranking_universes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recipient_participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supporter_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supporter_participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "support_records_source" CHECK("support_records"."source" IN ('self','third_party','operator_migration')),
	CONSTRAINT "support_records_state" CHECK("support_records"."state" IN ('pending','confirmed','partially_reversed','reversed','disputed')),
	CONSTRAINT "support_records_money" CHECK("support_records"."gross_minor" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_records_order` ON `support_records` (`order_id`);--> statement-breakpoint
CREATE INDEX `support_records_recipient` ON `support_records` (`universe_id`,`recipient_participant_id`,`state`);
--> statement-breakpoint
INSERT OR IGNORE INTO `participants` (`id`,`type`,`slug`,`display_name`,`country`,`category`,`lifecycle_state`,`publication_state`,`verification_state`,`moderation_state`,`ranking_eligible`,`created_at`,`updated_at`)
SELECT `id`,'business',`slug`,`name`,`country`,`sector`,
  CASE WHEN `verification`='suspended' THEN 'suspended' WHEN `verification`='verified' THEN 'active' ELSE 'draft' END,
  CASE WHEN `verification`='verified' THEN 'published' ELSE 'private' END,
  `verification`,'clear',`ranking_eligible`,`created_at`,`created_at`
FROM `companies`;
--> statement-breakpoint
INSERT OR IGNORE INTO `business_participants` (`participant_id`,`company_id`)
SELECT `id`,`id` FROM `companies`;
--> statement-breakpoint
INSERT OR IGNORE INTO `ranking_universes` (`id`,`key`,`participant_type`,`campaign_id`,`mode`,`currency`,`state`,`tie_break_rule`,`created_at`) VALUES
  ('business-preseason-test','business-preseason-test-eur','business','preseason','test','EUR','hidden','earliest_attainment',0),
  ('business-preseason-live','business-preseason-live-eur','business','preseason','live','EUR','draft','earliest_attainment',0);
