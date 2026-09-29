-- Workers refuses a single PBKDF2 call above 100k iterations, which is below
-- the 210k floor this table already enforces. Every sign-up and sign-in in the
-- deployed application therefore threw. The fix spends the same total work as a
-- chain of calls that each stay under the cap; that is a different derivation,
-- so it carries a different algorithm name and the pinned CHECK has to admit it.
--
-- Both names stay allowed. A row written by the superseded one-shot derivation
-- keeps its own name and is refused at verification rather than replayed under
-- the new rules, so nothing is silently accepted; those accounts go through
-- password reset. The iteration floor is unchanged.
--
-- SQLite cannot alter a CHECK in place, so the table is rebuilt: new table,
-- copy, drop, rename. One transaction, as D1 requires.
CREATE TABLE `account_credentials_new` (
	`account_id` text PRIMARY KEY NOT NULL,
	`algorithm` text NOT NULL,
	`iterations` integer NOT NULL,
	`salt` text NOT NULL,
	`hash` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_credentials_algorithm" CHECK("account_credentials_new"."algorithm" IN ('pbkdf2-sha256','pbkdf2-sha256-chained')),
	CONSTRAINT "account_credentials_iterations" CHECK("account_credentials_new"."iterations" >= 210000)
);
--> statement-breakpoint
INSERT INTO `account_credentials_new` (`account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at`)
	SELECT `account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at` FROM `account_credentials`;
--> statement-breakpoint
DROP TABLE `account_credentials`;
--> statement-breakpoint
ALTER TABLE `account_credentials_new` RENAME TO `account_credentials`;
