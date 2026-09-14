declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    STRIPE_TEST_SECRET_KEY?: string;
    STRIPE_TEST_WEBHOOK_SECRET?: string;
  }
}
