CREATE TABLE `business_work_email_claims` (
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`domain` text NOT NULL,
	`work_email` text NOT NULL,
	`verified_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`company_id`, `account_id`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "business_claims_domain" CHECK("business_work_email_claims"."work_email" LIKE '%@' || "business_work_email_claims"."domain")
);
--> statement-breakpoint
CREATE INDEX `business_claims_account` ON `business_work_email_claims` (`account_id`);--> statement-breakpoint
ALTER TABLE `business_application_drafts` ADD `registration_number` text;--> statement-breakpoint
ALTER TABLE `business_application_drafts` ADD `submitted_at` integer CONSTRAINT "business_drafts_submitted_verified" CHECK(`submitted_at` IS NULL OR `work_email_state` = 'verified');--> statement-breakpoint
ALTER TABLE `business_application_drafts` ADD `company_id` text CONSTRAINT "business_drafts_submitted" CHECK((`submitted_at` IS NULL) = (`company_id` IS NULL)) REFERENCES `companies`(`id`);
