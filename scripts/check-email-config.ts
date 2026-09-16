import { readMailConfig, type MailEnvironment } from "../lib/email/config.ts";

// Read-only check. No messages, DNS mutations, payloads or secrets in output.
try {
  const c = readMailConfig(process.env as MailEnvironment);
  console.log(JSON.stringify({
    configuration: "valid", environment: c.APP_ENV, transport: c.MAIL_PROVIDER,
    sendingEnabled: c.MAIL_ENABLED === "true",
    humanMailboxConfirmed: c.COMPANY_EMAIL_READY === "true",
    marketingEnabled: false,
    note: "Configuration only; does not prove DNS, mailbox, delivery or workflow readiness.",
  }, null, 2));
} catch {
  console.error("Invalid email configuration. See MASTER_PLAN Phase 4; no values printed.");
  process.exitCode = 1;
}
