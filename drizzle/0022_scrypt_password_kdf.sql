-- The password KDF moves from PBKDF2 to scrypt, because the deployed Workers
-- runtime refuses any PBKDF2 call above 100k iterations - through WebCrypto and
-- through node:crypto alike - and that is below the 210k floor this table
-- enforces. Every sign-up and sign-in threw. scrypt is a standard, memory-hard
-- password KDF that the same runtime runs at every rung of the OWASP ladder.
--
-- Two things change here, and the table has to be rebuilt for both because
-- SQLite cannot alter a CHECK in place.
--
-- 1. The algorithm CHECK admits 'scrypt-v1' beside 'pbkdf2-sha256'. The name is
--    versioned because r, p and the output length are pinned by the version
--    rather than stored, so a future change to any of them is a new name and a
--    credential can never be replayed under parameters it was not written with.
--    'pbkdf2-sha256' stays allowed so existing rows survive the copy; they are
--    refused at verification rather than reinterpreted, and those accounts go
--    through password reset. On Workers no such row can hold a valid credential
--    anyway, because the derivation that would have written it never completed.
--
-- 2. The cost CHECK gains an upper bound and becomes algorithm-aware. The column
--    means whatever the algorithm says it means: PBKDF2's iteration count, or
--    scrypt's N. The floor still stops a misconfiguration persisting a weak
--    credential. The ceiling is new: scrypt's memory and time are both linear in
--    N, so an unbounded N read back from a row is a resource-exhaustion
--    primitive, and one mistyped write could take a Worker down on the next
--    sign-in. Code enforces both bounds too; this is the copy that a write
--    bypassing the code still has to satisfy.
--
-- One transaction, as D1 requires.
CREATE TABLE `account_credentials_new` (
	`account_id` text PRIMARY KEY NOT NULL,
	`algorithm` text NOT NULL,
	`iterations` integer NOT NULL,
	`salt` text NOT NULL,
	`hash` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_credentials_algorithm" CHECK("account_credentials_new"."algorithm" IN ('pbkdf2-sha256','scrypt-v1')),
	CONSTRAINT "account_credentials_iterations" CHECK(("account_credentials_new"."algorithm" = 'pbkdf2-sha256' AND "account_credentials_new"."iterations" BETWEEN 210000 AND 4000000) OR ("account_credentials_new"."algorithm" = 'scrypt-v1' AND "account_credentials_new"."iterations" BETWEEN 16384 AND 1048576))
);
--> statement-breakpoint
INSERT INTO `account_credentials_new` (`account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at`)
	SELECT `account_id`,`algorithm`,`iterations`,`salt`,`hash`,`updated_at` FROM `account_credentials`;
--> statement-breakpoint
DROP TABLE `account_credentials`;
--> statement-breakpoint
ALTER TABLE `account_credentials_new` RENAME TO `account_credentials`;
