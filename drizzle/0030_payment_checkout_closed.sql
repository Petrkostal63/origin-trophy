-- When the payment provider closed an unpaid checkout (P0.5 reconciliation):
-- its company may start another at once instead of after the settling hour.
ALTER TABLE payment_orders ADD COLUMN provider_closed_at integer;
