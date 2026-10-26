-- People payments (lib/people/checkout.ts). The People launch universe in both
-- modes - the one lib/people/board.ts ranks (campaign people-launch, EUR) -
-- its pricing (one open tier, at least EUR 10, founder decision 2026-10-26),
-- and the payment terms a person accepted for an order (company orders keep
-- payment_terms_acceptances, whose company is required).
INSERT OR IGNORE INTO `ranking_universes`(`id`,`key`,`participant_type`,`campaign_id`,`mode`,`currency`,`state`,`tie_break_rule`,`created_at`)
  VALUES ('person-people-launch-test','person-people-launch-test-eur','person','people-launch','test','EUR','published','earliest_attainment',1793059200000),
         ('person-people-launch-live','person-people-launch-live-eur','person','people-launch','live','EUR','published','earliest_attainment',1793059200000);
--> statement-breakpoint
INSERT OR IGNORE INTO `pricing_versions`(`id`,`campaign_id`,`config_json`,`active`,`created_at`)
  VALUES ('people-eur-v1','people-launch','{"id":"people-eur-v1","campaignId":"people-launch","currency":"EUR","startsAt":0,"endsAt":null,"topupsEnabled":true,"minimumTopupMinor":1000,"foundingBadgeLimit":0,"tiers":[{"id":"people-standard","throughOrdinal":null,"minimumMinor":1000}]}',1,1793059200000);
--> statement-breakpoint
CREATE TABLE `person_payment_terms_acceptances` (
	`order_id` text PRIMARY KEY NOT NULL REFERENCES `payment_orders`(`id`),
	`account_id` text NOT NULL REFERENCES `accounts`(`id`),
	`terms_version` text NOT NULL,
	`accepted_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `person_payment_terms_account` ON `person_payment_terms_acceptances` (`account_id`,`accepted_at`);
