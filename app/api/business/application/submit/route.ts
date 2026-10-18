import { env, waitUntil } from "cloudflare:workers";
import { handleSubmitBusinessApplication } from "@/lib/business/endpoints";
import { AutoReviewService, autoReviewMode } from "@/lib/business/auto-review";
import { claudeJudge } from "@/lib/business/ai-review";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
// Thin wrapper: build the runtime context, delegate to the reviewed handler.
// Once a submission has committed, the automatic review (lib/business/auto-review.ts)
// may approve a clear-cut application; anything else stays for a person.
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return new Response(JSON.stringify({error:"auth_unavailable"}),
    {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
  const response=await handleSubmitBusinessApplication(request,context);
  const mode=autoReviewMode((env as {AUTO_REVIEW?:string}).AUTO_REVIEW);
  // First submissions only: a resubmission answers a person's request for
  // changes, and goes back to that person.
  if(mode!=="off"&&response.status===201) {
    // After the response: the person is not kept waiting for the checks
    // (review of #155, finding 4); the Worker keeps running until they finish.
    const review=(async()=>{
      try {
        const body=await response.clone().json() as {status?:string;companyId?:string};
        if(body.status==="submitted"&&typeof body.companyId==="string")
          await new AutoReviewService(context.db).run(body.companyId,context.now(),mode,fetch,
            claudeJudge((env as {ANTHROPIC_API_KEY?:string}).ANTHROPIC_API_KEY));
      } catch { console.error("auto_review_failed"); }
    })();
    waitUntil(review);
  }
  return response;
}
