-- Tightens the scrypt cost ceiling to a value the deployed runtime can actually
-- run, because the one 0022 set could not.
--
-- 0022 allowed scrypt-v1 rows up to N=1048576. scrypt's working set is
-- 128 * N * r bytes, so at r=8 that is 1 GiB - eight times a Worker isolate's
-- entire 128 MiB budget, shared with everything else the isolate does and with
-- every concurrent request. A ceiling nothing can run is not a guard: a
-- mistyped or corrupted row would have passed this CHECK and then failed inside
-- the runtime, which is exactly the resource-exhaustion case the ceiling was
-- added to prevent.
--
-- So the bound becomes the working set v1 actually deploys with: N=16384, which
-- is 16 MiB at r=8. Floor and ceiling are the same number, deliberately. r, p
-- and the output length are already pinned by the version name rather than
-- stored, and N is pinned with them: v1's cost is one value, not a range.
-- Spending more memory per derivation costs concurrency, is worth measuring, and
-- belongs in a scrypt-v2 with its own migration - never in a number read back
-- from a row.
--
-- Forward-only, rather than editing 0022, because 0022 has already been applied
-- to the founder preview database and a migration that has run somewhere is
-- history. pbkdf2-sha256 rows keep their own bounds and are still refused at
-- verification; this migration does not rewrite or delete any row.
--
-- SQLite cannot alter a CHECK in place, so the table is rebuilt in one
-- transaction, as D1 requires.
CREATE TABLE `account_credentials_new` (
	`account_id` text PRIMARY KEY NOT NULL,
	`algorithm` text NOT NULL,
	`iterations` integer NOT NULL,
	`salt` text NOT NULL,
	`hash` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_credentials_algorithm" CHECK("account_credentials_new"."algorithm" IN ('pbkdf2-sha256','scrypt-v1')),
	CONSTRAINT "account_credentials_iterations" CHECK(("account_credentials_new"."algorithm" = 'pbkdf2-sha256' AND "account_credentials_new"."iterations" BETWEEN 210000 AND 4000000) OR ("account_credentials_new"."algorithm" = 'scrypt-v1' AND "account_credentials_new"."iterations" = 16384))
);
--> statement-breakpoint
INSERT INTO `account_credentials_new` (`account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at`)
	SELECT `account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at` FROM `account_credentials`;
--> statement-breakpoint
DROP TABLE `account_credentials`;
--> statement-breakpoint
ALTER TABLE `account_credentials_new` RENAME TO `account_credentials`;
