-- Highest successfully authenticated TOTP step; consumed in the session/audit batch.
-- A newer enrollment resets it through the authorized bootstrap, never through login.
ALTER TABLE accounts ADD COLUMN totp_last_used_step integer
  CONSTRAINT accounts_totp_last_used_step CHECK (totp_last_used_step IS NULL OR (typeof(totp_last_used_step)='integer' AND totp_last_used_step >= 0));
