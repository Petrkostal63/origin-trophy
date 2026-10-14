-- People name reservations (founder decision 2026-10-14).
--
-- Numbered 0034: main ends at 0033 (launch waitlist).
--
-- Before payments for individuals open, a signed-up adult can reserve the public
-- display name they will appear under on the People board, so nobody else can
-- take it. A reservation is private: nothing here is published or ranked, and it
-- carries no support, rank credit or payment.
--
-- One active reservation per account and one per name. `name_key` is the name
-- folded for comparison (case, diacritics, spacing and punctuation removed), so
-- "Jána Nová" and "jana nova" are the same name. `founding_ordinal` numbers the
-- first 100 reservations: the non-ranking Founding Member badge. A released
-- reservation keeps its row and its ordinal; the ordinal is never reissued.
CREATE TABLE `person_name_reservations` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`display_name` text NOT NULL,
	`name_key` text NOT NULL,
	`adult_attested_at` integer NOT NULL,
	`founding_ordinal` integer,
	`created_at` integer NOT NULL,
	`released_at` integer,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "person_name_reservations_name" CHECK(length(`display_name`) BETWEEN 2 AND 40 AND length(`name_key`) BETWEEN 2 AND 40),
	CONSTRAINT "person_name_reservations_founding" CHECK(`founding_ordinal` IS NULL OR `founding_ordinal` BETWEEN 1 AND 100)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `person_name_reservations_account` ON `person_name_reservations` (`account_id`) WHERE `released_at` IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `person_name_reservations_key` ON `person_name_reservations` (`name_key`) WHERE `released_at` IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `person_name_reservations_founding` ON `person_name_reservations` (`founding_ordinal`) WHERE `founding_ordinal` IS NOT NULL;
