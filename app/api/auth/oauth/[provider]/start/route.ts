import { env } from "cloudflare:workers";
import { handleFederatedStart } from "@/lib/auth/federated-endpoints";
import { authContext } from "@/lib/auth/runtime";
import type { OidcEnvironment } from "@/lib/auth/oidc";
export const dynamic="force-dynamic";
// Thin wrapper: build the runtime context, delegate to the reviewed handler.
export async function GET(request:Request,{params}:{params:Promise<{provider:string}>}):Promise<Response> {
  const context=await authContext();
  if(!context)return new Response(null,{status:303,headers:{Location:"/sign-in?oauth=unavailable","Cache-Control":"no-store"}});
  return handleFederatedStart(request,context,env as OidcEnvironment,(await params).provider);
}
