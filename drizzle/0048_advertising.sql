-- Advertising (MASTER_PLAN §2.10, lib/ads/inventory.ts) on the placement and
-- campaign tables of migration 0000: a campaign shows one company's approved
-- logo, a short line and a link, in a labelled slot. Nothing here touches
-- support, the ledger or a ranking. Campaigns are created and decided by the
-- operator (scripts/ads.ts); each step is audited.
ALTER TABLE `ad_campaigns` ADD `headline` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `ad_campaigns` ADD `payment_reference` text;--> statement-breakpoint
ALTER TABLE `ad_campaigns` ADD `review_reason` text;--> statement-breakpoint
ALTER TABLE `ad_campaigns` ADD `reviewed_at` integer;--> statement-breakpoint
ALTER TABLE `ad_campaigns` ADD `created_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `ad_campaigns` ADD `updated_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- SQLite cannot add a CHECK to an existing table: the rules are triggers.
CREATE TRIGGER `ad_campaigns_valid_insert` BEFORE INSERT ON `ad_campaigns`
WHEN NEW.state NOT IN ('pending','approved','rejected','paused') OR substr(NEW.destination,1,8)<>'https://'
  OR length(NEW.destination)>500 OR NEW.ends_at<=NEW.starts_at OR length(NEW.headline)>80
BEGIN SELECT RAISE(ABORT,'invalid ad campaign'); END;--> statement-breakpoint
CREATE TRIGGER `ad_campaigns_valid_update` BEFORE UPDATE ON `ad_campaigns`
WHEN NEW.state NOT IN ('pending','approved','rejected','paused') OR substr(NEW.destination,1,8)<>'https://'
  OR length(NEW.destination)>500 OR NEW.ends_at<=NEW.starts_at OR length(NEW.headline)>80
BEGIN SELECT RAISE(ABORT,'invalid ad campaign'); END;--> statement-breakpoint
CREATE TABLE `ad_stats` (
	`campaign_id` text NOT NULL REFERENCES `ad_campaigns`(`id`),
	`day` text NOT NULL,
	`impressions` integer DEFAULT 0 NOT NULL,
	`clicks` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`campaign_id`,`day`),
	CONSTRAINT "ad_stats_counts" CHECK(`impressions` >= 0 AND `clicks` >= 0 AND length(`day`) = 10)
);
