import { env } from "cloudflare:workers";
import { handleResendWebhook } from "@/lib/email/resend-webhook";
import type { Database } from "@/lib/preseason/repository";
export const dynamic="force-dynamic";
// Thin wrapper: this Worker's database and webhook secret, then the reviewed
// handler, which checks the signature before it reads anything.
export async function POST(request:Request):Promise<Response> {
  const config=env as {DB?:D1Database;RESEND_WEBHOOK_SECRET?:string};
  return handleResendWebhook(request,{db:config.DB as unknown as Database|undefined,
    secret:config.RESEND_WEBHOOK_SECRET,now:Date.now()});
}
