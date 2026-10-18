-- A company's own profile (founder request, 2026-10-18): one line on why it
-- is here, a longer description and links to its website and social networks.
-- Written only by the company's own representatives, and only once the
-- company is verified; read publicly beside its board entry. Links are kept
-- as JSON validated by lib/business/profile.ts (https, the network's own host).
-- A reviewer can hide a profile (hidden_*), audited; a hidden profile shows nothing.
CREATE TABLE `company_profiles` (
	`company_id` text PRIMARY KEY NOT NULL,
	`why_here` text NOT NULL DEFAULT '',
	`about` text NOT NULL DEFAULT '',
	`links_json` text NOT NULL DEFAULT '[]',
	`updated_by` text NOT NULL,
	`updated_at` integer NOT NULL,
	`hidden_at` integer,
	`hidden_by` text,
	`hidden_reason` text,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`updated_by`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "company_profiles_lengths" CHECK(length(`why_here`)<=160 AND length(`about`)<=2000 AND length(`links_json`)<=4000)
);
