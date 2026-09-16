ALTER TABLE `auth_tokens` ADD `request_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `auth_tokens_request` ON `auth_tokens` (`request_id`);