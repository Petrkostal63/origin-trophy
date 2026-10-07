import { handlePreviewTopup } from "@/lib/business/endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrapper: the provisional rank effect of a proposed top-up. Writes nothing.
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  return handlePreviewTopup(request,context);
}
