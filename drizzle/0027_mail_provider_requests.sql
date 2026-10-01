-- A key owns one encrypted wire payload for its lifetime. Existing pending
-- outboxes must finish with their old v1 renderer, even if no attempt was recorded.
CREATE TABLE mail_provider_requests (
  delivery_key text PRIMARY KEY NOT NULL,
  purpose text NOT NULL,
  renderer_version text NOT NULL CHECK(renderer_version IN ('v1','current')),
  envelope_version text,
  envelope_key_id text,
  envelope_nonce text,
  envelope_ciphertext text,
  created_at integer NOT NULL,
  CHECK (
    (envelope_version IS NULL AND envelope_key_id IS NULL AND envelope_nonce IS NULL AND envelope_ciphertext IS NULL)
    OR
    (envelope_version IS NOT NULL AND envelope_key_id IS NOT NULL AND envelope_nonce IS NOT NULL AND envelope_ciphertext IS NOT NULL)
  )
);
--> statement-breakpoint
INSERT INTO mail_provider_requests(delivery_key,purpose,renderer_version,created_at)
SELECT delivery_key,purpose,'v1',created_at FROM auth_mail_outbox WHERE state='pending';
--> statement-breakpoint
INSERT INTO mail_provider_requests(delivery_key,purpose,renderer_version,created_at)
SELECT delivery_key,purpose,'v1',created_at FROM application_mail_outbox WHERE state='pending';
--> statement-breakpoint
-- A persisted payload cannot be replaced, including by an accidental repair.
CREATE TRIGGER mail_provider_request_immutable BEFORE UPDATE ON mail_provider_requests
WHEN OLD.envelope_ciphertext IS NOT NULL
BEGIN SELECT RAISE(ABORT,'Mail provider request is immutable'); END;
