import { handleStartPersonCheckout } from "@/lib/people/endpoints";
import { personCheckoutProvider } from "@/lib/people/checkout-runtime";
import { authContext } from "@/lib/auth/runtime";
export const dynamic="force-dynamic";
const unavailable=()=>new Response(JSON.stringify({error:"auth_unavailable"}),
  {status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"}});
// Thin wrapper: build the runtime context and the provider, delegate to the
// reviewed handler. POST only - starting a checkout is an action.
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  if(!context)return unavailable();
  return handleStartPersonCheckout(personCheckoutProvider(context.appOrigin))(request,context);
}
