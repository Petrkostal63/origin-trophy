CREATE TABLE `application_terms_acceptances` (
	`id` text PRIMARY KEY NOT NULL,
	`application_id` text NOT NULL,
	`company_id` text NOT NULL,
	`account_id` text NOT NULL,
	`terms_version` text NOT NULL,
	`application_revision` integer NOT NULL,
	`accepted_at` integer NOT NULL,
	`mutation_id` text NOT NULL,
	FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "terms_acceptances_version" CHECK(length(trim("application_terms_acceptances"."terms_version")) > 0 AND length("application_terms_acceptances"."terms_version") <= 100)
);
--> statement-breakpoint
CREATE INDEX `terms_acceptances_application` ON `application_terms_acceptances` (`application_id`,`accepted_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `terms_acceptances_round` ON `application_terms_acceptances` (`application_id`,`application_revision`);--> statement-breakpoint
CREATE UNIQUE INDEX `terms_acceptances_mutation` ON `application_terms_acceptances` (`mutation_id`);