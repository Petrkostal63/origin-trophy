import { handleUpdatePreferredLocale } from "@/lib/auth/locale-endpoint";
import { authContext } from "@/lib/auth/runtime";
import { authError } from "@/lib/auth/http";
export const dynamic="force-dynamic";
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleUpdatePreferredLocale(request,context):authError("auth_unavailable",503);
}
