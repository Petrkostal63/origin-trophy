-- Visits a company's profile sends to its own links (lib/business/outbound.ts):
-- one aggregate counter per company and UTC day. No cookie, no IP, no visitor
-- data is stored, only the count.
CREATE TABLE `outbound_clicks` (
	`company_id` text NOT NULL,
	`day` text NOT NULL,
	`clicks` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`company_id`, `day`),
	CONSTRAINT "outbound_clicks_day" CHECK(length(`day`) = 10),
	CONSTRAINT "outbound_clicks_count" CHECK(`clicks` >= 0)
);
