import { handlePersonPortraitContent } from "@/lib/people/endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrappers: build the runtime context, delegate to the reviewed handlers.
export async function GET(request:Request,{params}:{params:Promise<{portraitId:string}>}):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  const {portraitId}=await params;
  return handlePersonPortraitContent(request,context,portraitId);
}
