import vinext from "vinext";
import { defineConfig, loadEnv } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "vinext/server/fetch-handler",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

/**
 * Local end-to-end runs (`vite dev` only, never a build): the app gets its
 * environment from the ignored `.env` file, the mail queue, and a local mail
 * Worker (workers/mail/dev.ts) that captures mail to `.test` addresses into
 * the dev server log instead of sending it. Both Workers share the local D1.
 */
const MAIL_QUEUE = "origin-trophy-mail-local";
const APP_KEYS = ["APP_ENV", "APP_BASE_URL", "AUTH_CSRF_SECRET", "AUTH_MAIL_ENVELOPE_KEY", "AUTH_MAIL_ENVELOPE_KEY_ID",
  "STRIPE_TEST_SECRET_KEY", "STRIPE_TEST_WEBHOOK_SECRET"];
const MAIL_KEYS = ["APP_ENV", "APP_BASE_URL", "AUTH_MAIL_ENVELOPE_KEY", "AUTH_MAIL_ENVELOPE_KEY_ID", "MAIL_ENABLED",
  "MAIL_PROVIDER", "COMPANY_EMAIL_READY", "MAIL_FROM", "MAIL_FROM_NAME", "MAIL_REPLY_TO"];
const pick = (env: Record<string, string>, keys: string[]) =>
  Object.fromEntries(keys.filter((key) => env[key]).map((key) => [key, env[key]]));

function localEndToEnd(mode: string) {
  const env = loadEnv(mode, process.cwd(), "");
  if (env.LOCAL_E2E !== "true") return null;
  const producers = ["AUTH_RESET_QUEUE", "AUTH_VERIFICATION_QUEUE", "BUSINESS_WORK_EMAIL_QUEUE"]
    .map((binding) => ({ binding, queue: MAIL_QUEUE }));
  return {
    app: { ...localBindingConfig, vars: pick(env, APP_KEYS), queues: { producers } },
    mail: {
      name: "origin-trophy-mail-local", main: "./workers/mail/dev.ts", compatibility_flags: ["nodejs_compat"],
      d1_databases: localBindingConfig.d1_databases, vars: pick(env, MAIL_KEYS),
      queues: { consumers: [{ queue: MAIL_QUEUE, max_batch_size: 10, max_batch_timeout: 1 }] },
    },
  };
}

export default defineConfig(async ({ command, mode }) => {
  // Use Miniflare's local Request.cf placeholder unless fetching is requested.
  process.env.CLOUDFLARE_CF_FETCH_ENABLED ??= "false";
  process.env.WRANGLER_SEND_METRICS ??= "false";

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.WRANGLER_REGISTRY_PATH ??= ".wrangler/dev-registry";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  const e2e = command === "serve" ? localEndToEnd(mode) : null;

  return {
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: e2e ? e2e.app : localBindingConfig,
        auxiliaryWorkers: e2e ? [{ config: e2e.mail }] : undefined,
      }),
    ],
  };
});
