-- Existing accounts and queued messages keep English; never infer from address/country.
ALTER TABLE accounts ADD preferred_locale text NOT NULL DEFAULT 'en'
  CONSTRAINT accounts_preferred_locale CHECK(preferred_locale IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
--> statement-breakpoint
ALTER TABLE auth_mail_outbox ADD locale text NOT NULL DEFAULT 'en'
  CONSTRAINT auth_mail_outbox_locale CHECK(locale IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
--> statement-breakpoint
ALTER TABLE application_mail_outbox ADD locale text NOT NULL DEFAULT 'en'
  CONSTRAINT application_mail_outbox_locale CHECK(locale IN ('en','cs','de','fr','es','pt','it','pl','uk','ru','ar','hi','bn','zh','ja','ko','id','tr','vi','nl'));
