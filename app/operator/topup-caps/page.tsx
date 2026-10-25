import { notFound, redirect } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { readCapCompaniesFor } from "@/lib/business/topup-cap-server";
import { getLanguage } from "@/lib/i18n/server";
import { topupCapCopy } from "@/lib/i18n/topup-caps";
import { TopupCapWorkspace } from "@/components/topup-cap-workspace";
export const dynamic="force-dynamic";
/**
 * Not found for anyone who is not a verified platform operator, like /admin:
 * the page decides nothing, every grant authorizes again on the server.
 */
export default async function TopupCapPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)notFound();
  const [queue,{locale}]=await Promise.all([readCapCompaniesFor(viewer.accountId),getLanguage()]);
  if(queue.state==="forbidden")notFound();
  return <main className="flow-page flow-wide" lang={locale} dir={locale==="ar"?"rtl":"ltr"}>
    <h1>{topupCapCopy(locale).title}</h1>
    <TopupCapWorkspace initial={queue.state==="ok"?queue.companies:null} locale={locale}/>
  </main>;
}
