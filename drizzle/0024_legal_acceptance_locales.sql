ALTER TABLE `business_application_drafts` ADD COLUMN `attestation_locale` text;
--> statement-breakpoint
UPDATE `business_application_drafts`
SET `attestation_locale`='en'
WHERE `attestation_version` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `brand_assets` ADD COLUMN `permission_locale` text;
--> statement-breakpoint
UPDATE `brand_assets`
SET `permission_locale`='en'
WHERE `permission_version` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `application_terms_acceptances`
ADD COLUMN `terms_locale` text NOT NULL DEFAULT 'en'
CHECK(length(`terms_locale`)=2);
