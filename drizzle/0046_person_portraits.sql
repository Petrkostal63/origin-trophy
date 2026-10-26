-- People portraits (lib/people/portrait.ts): one per account, bytes checked
-- from their own header (PNG, JPEG or WebP only, at most 256 KiB), public only
-- once a reviewer approved it - no vulgar, offensive or someone else's photo.
CREATE TABLE `person_portraits` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`mime_type` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`byte_size` integer NOT NULL,
	`checksum` text NOT NULL,
	`bytes` blob NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`review_reason` text,
	`reviewed_by` text,
	`reviewed_at` integer,
	`review_mutation_id` text,
	`rights_attested_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "person_portraits_state" CHECK(`state` IN ('pending','approved','rejected')),
	CONSTRAINT "person_portraits_type" CHECK(`mime_type` IN ('image/png','image/jpeg','image/webp')),
	CONSTRAINT "person_portraits_size" CHECK(`byte_size` BETWEEN 1 AND 262144 AND length(`bytes`) = `byte_size`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `person_portraits_account` ON `person_portraits` (`account_id`);--> statement-breakpoint
CREATE INDEX `person_portraits_queue` ON `person_portraits` (`state`,`updated_at`);
