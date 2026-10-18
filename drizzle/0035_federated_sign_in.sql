-- Sign-in with Google and Apple (founder request, 2026-10-18).
--
-- `account_identities` links a provider's stable subject to an account, so a
-- person who changes their Google or Apple address keeps their account. One
-- subject belongs to one account; an account may hold several identities.
--
-- `oauth_states` holds one in-flight sign-in: the state the provider echoes
-- back, the nonce its ID token must carry and the PKCE verifier. A row is
-- consumed (deleted) exactly once and is useless after ten minutes; it also
-- carries a hash of the browser-binding cookie, so a sign-in started in one
-- browser cannot be completed in another (login CSRF).
CREATE TABLE `account_identities` (
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`account_id` text NOT NULL,
	`email` text,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`provider`, `subject`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "account_identities_provider" CHECK("account_identities"."provider" IN ('google','apple'))
);
--> statement-breakpoint
CREATE INDEX `account_identities_account` ON `account_identities` (`account_id`);
--> statement-breakpoint
CREATE TABLE `oauth_states` (
	`state` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`nonce` text NOT NULL,
	`verifier` text NOT NULL,
	`binding_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	CONSTRAINT "oauth_states_provider" CHECK("oauth_states"."provider" IN ('google','apple'))
);
--> statement-breakpoint
CREATE INDEX `oauth_states_expiry` ON `oauth_states` (`expires_at`);
