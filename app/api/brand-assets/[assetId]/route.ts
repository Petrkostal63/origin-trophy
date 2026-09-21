import { handleBrandAssetContent } from "@/lib/business/brand-endpoints";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
/**
 * The only public read of a brand asset, and the only place the "approved
 * assets render publicly, nothing else does" invariant is decided. The handler
 * resolves the viewer itself, because this route must also serve an anonymous
 * caller an approved logo.
 */
export async function GET(request:Request,
  {params}:{params:Promise<{assetId:string}>}):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  const {assetId}=await params;
  return handleBrandAssetContent(request,context,assetId);
}
