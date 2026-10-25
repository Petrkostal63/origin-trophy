import { notFound, redirect } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { readBlockedCompaniesFor } from "@/lib/business/reentry-server";
import { getLanguage } from "@/lib/i18n/server";
import { reentryCopy } from "@/lib/i18n/reentry";
import { ReentryWorkspace } from "@/components/reentry-workspace";
export const dynamic="force-dynamic";
/**
 * Not found for anyone who is not a verified platform operator, like /admin:
 * the page decides nothing, every approval authorizes again on the server.
 */
export default async function ReentryPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)notFound();
  const [queue,{locale}]=await Promise.all([readBlockedCompaniesFor(viewer.accountId),getLanguage()]);
  if(queue.state==="forbidden")notFound();
  return <main className="flow-page flow-wide" lang={locale} dir={locale==="ar"?"rtl":"ltr"}>
    <h1>{reentryCopy(locale).title}</h1>
    <ReentryWorkspace initial={queue.state==="ok"?queue.companies:null} locale={locale}/>
  </main>;
}
