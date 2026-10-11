-- P0.5 checkout, test mode (lib/business/checkout.ts).
-- The payment terms a member accepted for one order, recorded with that order:
-- the order cannot exist without them, and they name the exact version.
CREATE TABLE payment_terms_acceptances (
  order_id text PRIMARY KEY NOT NULL REFERENCES payment_orders(id),
  account_id text NOT NULL REFERENCES accounts(id),
  company_id text NOT NULL REFERENCES companies(id),
  terms_version text NOT NULL,
  accepted_at integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX payment_terms_account ON payment_terms_acceptances(account_id, accepted_at);
--> statement-breakpoint
-- An entry checkout holds its tier's place until it expires; counting the holds
-- is a range read over campaign, mode, kind and expiry.
CREATE INDEX orders_holds ON payment_orders(campaign_id, mode, kind, expires_at);
--> statement-breakpoint
-- Which founding entry an order made: read for every held order when places are counted.
CREATE INDEX `founding_order` ON `founding_entries` (`order_id`);
