-- Daily operations alert to the founder (lib/email/ops-alert.ts): at most one
-- per UTC day, sent only when something needs attention. The row is the
-- record of what was reported and whether it went out.
CREATE TABLE `ops_alerts` (
	`day` text PRIMARY KEY NOT NULL,
	`summary` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`provider_message_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "ops_alerts_day" CHECK(length(`day`) IN (10,12)),
	CONSTRAINT "ops_alerts_state" CHECK(`state` IN ('pending','sent','failed')),
	CONSTRAINT "ops_alerts_attempts" CHECK(`attempts` >= 0)
);
