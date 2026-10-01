-- Platform roles, a login name, and the admin second factor.
--
-- `platform_role` is what an account may do to the platform: 'user' is everyone
-- who signs up, 'admin' reaches the administration surface, 'guest' may read the
-- whole product and change nothing. It is a different axis from the
-- company-scoped membership roles and neither implies the other.
--
-- `username` lets the two operational accounts sign in as `admin-origin` and
-- `guest` rather than as an address. It is nullable because every ordinary
-- account signs in with its email and has none. The unique index is partial so
-- those NULLs do not collide with each other.
--
-- `totp_secret` holds the admin's second-factor secret **sealed**, never in the
-- clear: it is written by the same SecretProtector envelope the mail outbox uses,
-- so a database read alone does not yield a working second factor.
--
-- SQLite cannot add a CHECK with ALTER TABLE, and rebuilding `accounts` would
-- mean dropping a table half the schema references. Triggers give the same
-- defence in depth without that risk: a write that tries to invent a role, or to
-- give an ordinary account a login name that is not a login name, is refused by
-- the database whether or not the code asked for it. This matters most for the
-- direction that would be worst - a row quietly appearing with 'admin'.
ALTER TABLE `accounts` ADD COLUMN `platform_role` text DEFAULT 'user' NOT NULL;
--> statement-breakpoint
ALTER TABLE `accounts` ADD COLUMN `username` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD COLUMN `totp_secret` text;
--> statement-breakpoint
ALTER TABLE `accounts` ADD COLUMN `totp_enrolled_at` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_username` ON `accounts` (`username`) WHERE `username` IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER `accounts_platform_role_insert` BEFORE INSERT ON `accounts`
	WHEN NEW.`platform_role` NOT IN ('user','admin','guest')
	BEGIN SELECT RAISE(ABORT,'accounts.platform_role must be user, admin or guest'); END;
--> statement-breakpoint
CREATE TRIGGER `accounts_platform_role_update` BEFORE UPDATE ON `accounts`
	WHEN NEW.`platform_role` NOT IN ('user','admin','guest')
	BEGIN SELECT RAISE(ABORT,'accounts.platform_role must be user, admin or guest'); END;
--> statement-breakpoint
CREATE TRIGGER `accounts_username_insert` BEFORE INSERT ON `accounts`
	WHEN NEW.`username` IS NOT NULL AND (length(NEW.`username`) < 3 OR length(NEW.`username`) > 32
		OR NEW.`username` <> lower(NEW.`username`)
		OR NEW.`username` GLOB '*[^a-z0-9-]*'
		OR NEW.`username` GLOB '-*' OR NEW.`username` GLOB '*-')
	BEGIN SELECT RAISE(ABORT,'accounts.username must be 3-32 lowercase letters, digits or inner hyphens'); END;
--> statement-breakpoint
CREATE TRIGGER `accounts_username_update` BEFORE UPDATE ON `accounts`
	WHEN NEW.`username` IS NOT NULL AND (length(NEW.`username`) < 3 OR length(NEW.`username`) > 32
		OR NEW.`username` <> lower(NEW.`username`)
		OR NEW.`username` GLOB '*[^a-z0-9-]*'
		OR NEW.`username` GLOB '-*' OR NEW.`username` GLOB '*-')
	BEGIN SELECT RAISE(ABORT,'accounts.username must be 3-32 lowercase letters, digits or inner hyphens'); END;
