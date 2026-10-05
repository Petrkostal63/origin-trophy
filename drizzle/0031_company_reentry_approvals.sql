-- An operator's approval for a company to start a new entry checkout after it
-- LOST a bank dispute (founder decision, 2026-10-05). The lost dispute itself is
-- derived from payment_events and support_records; only the approval is stored.
-- One approval clears the block for that dispute's order only: a later lost
-- dispute is another order and blocks again. Never updated or deleted.
CREATE TABLE `company_reentry_approvals` (
	`dispute_order_id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`approved_by` text NOT NULL,
	`approved_at` integer NOT NULL,
	`note` text NOT NULL,
	FOREIGN KEY (`dispute_order_id`) REFERENCES `payment_orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reentry_note" CHECK(length(`note`) BETWEEN 1 AND 2000)
);
--> statement-breakpoint
CREATE INDEX `reentry_company` ON `company_reentry_approvals` (`company_id`);
