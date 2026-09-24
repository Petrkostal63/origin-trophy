import { z } from "zod";

// The company's human mail. Google Workspace exists with one user, the
// primary mailbox office@origintrophy.com (read in the Admin console on
// 2026-09-24). The four addresses below are the planned aliases of that
// mailbox; on that date none of them existed yet (no aliases, no groups), and
// creating them is the founder's call. Code never provisions or reconfigures
// Workspace. COMPANY_EMAIL_READY is set only once they exist and the
// inbound/reply smoke test has passed; it gates the public contact links.
export const companyEmail = Object.freeze({
  provider: "google-workspace",
  primary: "office@origintrophy.com",
  hello: "hello@origintrophy.com",
  support: "support@origintrophy.com",
  billing: "billing@origintrophy.com",
  legal: "legal@origintrophy.com",
});
export type ContactPurpose = "hello" | "support" | "billing" | "legal";
export type MailEnvironment = {
  APP_ENV?: string; APP_BASE_URL?: string; COMPANY_EMAIL_READY?: string;
  MAIL_ENABLED?: string; MAIL_PROVIDER?: string; MAIL_FROM?: string;
  MAIL_FROM_NAME?: string; MAIL_REPLY_TO?: string;
  RESEND_API_KEY?: string; RESEND_WEBHOOK_SECRET?: string;
  MARKETING_ENABLED?: string; MARKETING_PROVIDER?: string;
  MARKETING_FROM?: string; MARKETING_REPLY_TO?: string;
};
export class MailConfigurationError extends Error {
  constructor() { super("Invalid email configuration"); }
}
/**
 * The only hosts production mail links may point to: the public domain, apex
 * or www, and the founder-only Cloudflare preview while it is the deployment
 * (docs/DEPLOYMENT.md pins the same origin). Anything else in production is a
 * misconfiguration and fails closed, so a link can never be minted for a host
 * we do not serve.
 */
export const PRODUCTION_MAIL_HOSTS: readonly string[] = Object.freeze(
  ["origintrophy.com", "www.origintrophy.com", "origin-trophy.petrko63.workers.dev"]);
const flag = z.enum(["true", "false"]).default("false");
const address = z.string().email().max(254).refine(value => !/[\r\n]/.test(value));
const schema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_BASE_URL: z.string().url().default("https://origintrophy.com"),
  COMPANY_EMAIL_READY: flag,
  MAIL_ENABLED: flag,
  MAIL_PROVIDER: z.enum(["disabled", "capture", "resend"]).default("disabled"),
  MAIL_FROM: address.default("notifications@mail.origintrophy.com"),
  MAIL_FROM_NAME: z.string().min(1).max(80).regex(/^[^<>\r\n]+$/).default("Origin Trophy"),
  MAIL_REPLY_TO: z.enum(["support@origintrophy.com", "billing@origintrophy.com", "legal@origintrophy.com", "hello@origintrophy.com"]).default("support@origintrophy.com"),
  // No marketing transport yet: fail closed rather than share transactional Resend.
  MARKETING_ENABLED: z.literal("false").default("false"),
  MARKETING_PROVIDER: z.literal("disabled").default("disabled"),
  MARKETING_FROM: address.default("newsletter@news.origintrophy.com"),
  MARKETING_REPLY_TO: address.default("hello@origintrophy.com"),
});
export function readMailConfig(env: MailEnvironment) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) throw new MailConfigurationError();
  const c = parsed.data;
  const url = new URL(c.APP_BASE_URL);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/"
    || (url.protocol !== "https:" && !(url.protocol === "http:" && local && c.APP_ENV !== "production"))
    || (c.APP_ENV === "production" && (!PRODUCTION_MAIL_HOSTS.includes(url.hostname) || url.port))
    || c.MAIL_FROM.split("@")[1] !== "mail.origintrophy.com"
    || c.MARKETING_FROM.split("@")[1] !== "news.origintrophy.com"
    || c.MARKETING_REPLY_TO !== companyEmail.hello
    || (c.APP_ENV === "production" && c.MAIL_PROVIDER === "capture")
    || (c.MAIL_ENABLED === "true" && c.MAIL_PROVIDER === "disabled")
    || (c.MAIL_ENABLED === "true" && c.MAIL_PROVIDER === "resend"
      && (c.APP_ENV !== "production" || c.COMPANY_EMAIL_READY !== "true" || !env.RESEND_API_KEY?.trim()))
  ) throw new MailConfigurationError();
  return { ...c, APP_BASE_URL: url.origin };
}
/** No public contact link before inbound/reply smoke tests are confirmed. */
export function contactDestination(env: MailEnvironment, purpose: ContactPurpose) {
  return readMailConfig(env).COMPANY_EMAIL_READY === "true" ? "mailto:" + companyEmail[purpose] : null;
}
/** Trusted app-relative paths only; not a token issuer or route-existence check. */
export function mailAppUrl(env: MailEnvironment, path: string) {
  const c = readMailConfig(env);
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\r\n]/.test(path)) throw new MailConfigurationError();
  const url = new URL(path, c.APP_BASE_URL);
  if (url.origin !== c.APP_BASE_URL) throw new MailConfigurationError();
  return url.href;
}
