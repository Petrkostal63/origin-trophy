ALTER TABLE `accounts` ADD `preferred_locale` text DEFAULT 'en' NOT NULL
  CONSTRAINT "accounts_preferred_locale" CHECK(`preferred_locale` IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
--> statement-breakpoint
ALTER TABLE `auth_mail_outbox` ADD `locale` text DEFAULT 'en' NOT NULL
  CONSTRAINT "auth_mail_outbox_locale" CHECK(`locale` IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
--> statement-breakpoint
ALTER TABLE `application_mail_outbox` ADD `locale` text DEFAULT 'en' NOT NULL
  CONSTRAINT "application_mail_outbox_locale" CHECK(`locale` IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
