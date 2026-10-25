import { handleResendMail } from "@/lib/email/resend-endpoints";
import { authContext } from "@/lib/auth/runtime";
import { authError } from "@/lib/auth/http";
export const dynamic="force-dynamic";
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleResendMail(request,context):authError("auth_unavailable",503);
}
