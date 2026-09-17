import { handleReadNotificationPreferences, handleUpdateNotificationPreferences } from "@/lib/auth/endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrapper: build the runtime context, delegate to the reviewed handler.
export async function GET(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  return handleReadNotificationPreferences(request,context);
}
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  return handleUpdateNotificationPreferences(request,context);
}
