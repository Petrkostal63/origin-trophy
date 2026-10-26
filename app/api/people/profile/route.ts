import { handleReadPersonProfile, handleSubmitPersonProfile } from "@/lib/people/endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrappers: build the runtime context, delegate to the reviewed handlers.
export async function GET(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleReadPersonProfile(request,context):unavailable();
}
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleSubmitPersonProfile(request,context):unavailable();
}
