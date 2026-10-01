import { handleFinalBusinessReview } from "@/lib/business/final-review-endpoints";
import { authContext } from "@/lib/auth/runtime";
import { authError } from "@/lib/auth/http";
export const dynamic="force-dynamic";
export async function POST(request:Request):Promise<Response> {
  const context=await authContext();
  return context?handleFinalBusinessReview(request,context,"rejected"):authError("auth_unavailable",503);
}
