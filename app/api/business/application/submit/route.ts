import { handleSubmitBusinessApplication } from "@/lib/business/endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
// Thin wrapper: build the runtime context, delegate to the reviewed handler.
// The automatic review of a new application runs in the mail Worker's sweep
// (lib/business/auto-review-sweep.ts), within a minute or two of submission.
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return new Response(JSON.stringify({error:"auth_unavailable"}),
    {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
  return handleSubmitBusinessApplication(request,context);
}
