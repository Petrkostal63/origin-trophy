import { env } from "cloudflare:workers";
import { handleSubmitBusinessApplication } from "@/lib/business/endpoints";
import { AutoReviewService } from "@/lib/business/auto-review";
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
  if((env as {AUTO_REVIEW?:string}).AUTO_REVIEW==="on"&&(response.status===200||response.status===201)) {
    try {
      const body=await response.clone().json() as {status?:string;companyId?:string};
      if((body.status==="submitted"||body.status==="resubmitted")&&typeof body.companyId==="string")
        await new AutoReviewService(context.db).run(body.companyId,context.now());
    } catch { console.error("auto_review_failed"); }
  }
  return response;
}
