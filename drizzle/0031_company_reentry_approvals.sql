-- An operator's approval for a company to start a new entry checkout after it
-- LOST a bank dispute (founder decision, 2026-10-05). The lost dispute itself is
-- derived from payment_events and support_records; only the approval is stored.
-- payment_events.lost_minor is the one fact that makes "lost" derivable on its
-- own: how much of the payment the bank has taken back in disputes LOST, written
-- by the reconciler in the same batch as the state, so a lost dispute is still
-- known while another is open, after a later refund, or until one is won.
-- An approval covers the lost amount recorded when it was given (lost_minor): it
-- clears that dispute only, and a further loss on the same order, or a later
-- order, blocks again. Never updated or deleted.
ALTER TABLE `payment_events` ADD COLUMN `lost_minor` integer NOT NULL DEFAULT 0 CONSTRAINT "events_lost" CHECK(`lost_minor` >= 0);
--> statement-breakpoint
CREATE TABLE `company_reentry_approvals` (
	`dispute_order_id` text NOT NULL,
	`lost_minor` integer NOT NULL,
	`company_id` text NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	`note` text NOT NULL,
	FOREIGN KEY (`dispute_order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	PRIMARY KEY(`dispute_order_id`, `lost_minor`),
	CONSTRAINT "reentry_lost" CHECK(`lost_minor` > 0),
	CONSTRAINT "reentry_note" CHECK(length(`note`) BETWEEN 1 AND 2000)
);
--> statement-breakpoint
CREATE INDEX `reentry_company` ON `company_reentry_approvals` (`company_id`);
