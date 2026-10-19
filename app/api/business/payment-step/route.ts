import { handleReadPaymentStep } from "@/lib/business/endpoints";
import { authContext } from "@/lib/auth/runtime";
import { checkoutProvider } from "@/lib/business/checkout-runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrapper: build the runtime context, delegate to the reviewed handler.
// GET only - the payment step is a server-derived state in this slice, not an
// action, so there is deliberately no POST to export.
export async function GET(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  return handleReadPaymentStep(request,context,checkoutProvider(context.appOrigin)!==null);
}
