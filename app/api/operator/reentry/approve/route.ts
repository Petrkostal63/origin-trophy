import { handleApproveReentry } from "@/lib/business/reentry-endpoints";
import { authContext } from "@/lib/auth/runtime";
import { authError } from "@/lib/auth/http";
export const dynamic="force-dynamic";
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleApproveReentry(request,context):authError("auth_unavailable",503);
}
