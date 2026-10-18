import { env } from "cloudflare:workers";
import { handleFederatedCallback } from "@/lib/auth/federated-endpoints";
import { authContext } from "@/lib/auth/runtime";
import type { OidcEnvironment } from "@/lib/auth/oidc";
export const dynamic="force-dynamic";
// Google returns with a GET, Apple with a form POST; one reviewed handler for both.
async function handle(request:Request,{params}:{params:Promise<{provider:string}>}):Promise<Response> {
  const context=await authContext();
  if(!context)return new Response(null,{status:303,headers:{Location:"/sign-in?oauth=unavailable","Cache-Control":"no-store"}});
  return handleFederatedCallback(request,context,env as OidcEnvironment,(await params).provider);
}
export { handle as GET, handle as POST };
