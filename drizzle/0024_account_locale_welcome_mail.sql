ALTER TABLE accounts ADD COLUMN locale text NOT NULL DEFAULT 'en';
ALTER TABLE auth_mail_outbox ADD COLUMN locale text NOT NULL DEFAULT 'en';
ALTER TABLE application_mail_outbox ADD COLUMN locale text NOT NULL DEFAULT 'en';

CREATE TABLE account_mail_outbox (
  id text PRIMARY KEY NOT NULL,
  event_id text NOT NULL,
  account_id text NOT NULL,
  purpose text NOT NULL,
  recipient_email text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  delivery_key text NOT NULL,
  state text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  last_error_at integer,
  delivered_at integer,
  provider_message_id text,
  template_version text,
  delivery_status text,
  delivery_status_at integer,
  event_at integer NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  CONSTRAINT account_mail_purpose CHECK(purpose IN ('account_welcome','security_password_changed')),
  CONSTRAINT account_mail_state CHECK(state IN ('pending','delivered','failed','cancelled')),
  CONSTRAINT account_mail_attempts CHECK(attempts >= 0),
  CONSTRAINT account_mail_delivered CHECK(state <> 'delivered' OR delivered_at IS NOT NULL)
);
CREATE UNIQUE INDEX account_mail_event ON account_mail_outbox(event_id);
CREATE UNIQUE INDEX account_mail_delivery_key ON account_mail_outbox(delivery_key);
CREATE INDEX account_mail_pending ON account_mail_outbox(state,created_at);
CREATE INDEX account_mail_provider_message ON account_mail_outbox(provider_message_id);
