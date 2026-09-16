PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_payment_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`participant_id` text NOT NULL,
	`company_id` text,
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
	FOREIGN KEY (`participant_id`) REFERENCES `participants`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`pricing_version_id`) REFERENCES `pricing_versions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "orders_mode" CHECK("__new_payment_orders"."mode" IN ('test','live')),
	CONSTRAINT "orders_kind" CHECK("__new_payment_orders"."kind" IN ('entry','topup','advertising','games')),
	CONSTRAINT "orders_money" CHECK("__new_payment_orders"."amount_minor" > 0 AND "__new_payment_orders"."support_minor" >= 0 AND "__new_payment_orders"."support_minor" <= "__new_payment_orders"."amount_minor")
);
--> statement-breakpoint
INSERT INTO `__new_payment_orders`("id", "participant_id", "company_id", "campaign_id", "mode", "kind", "amount_minor", "support_minor", "currency", "pricing_version_id", "pricing_tier_id", "provider_checkout_id", "created_at", "expires_at") SELECT `o`.`id`, `bp`.`participant_id`, `o`.`company_id`, `o`.`campaign_id`, `o`.`mode`, `o`.`kind`, `o`.`amount_minor`, `o`.`support_minor`, `o`.`currency`, `o`.`pricing_version_id`, `o`.`pricing_tier_id`, `o`.`provider_checkout_id`, `o`.`created_at`, `o`.`expires_at` FROM `payment_orders` `o` LEFT JOIN `business_participants` `bp` ON `bp`.`company_id` = `o`.`company_id`;--> statement-breakpoint
DROP TABLE `payment_orders`;--> statement-breakpoint
ALTER TABLE `__new_payment_orders` RENAME TO `payment_orders`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_checkout` ON `payment_orders` (`provider_checkout_id`);--> statement-breakpoint
CREATE INDEX `orders_company` ON `payment_orders` (`company_id`);--> statement-breakpoint
CREATE INDEX `orders_participant` ON `payment_orders` (`participant_id`);