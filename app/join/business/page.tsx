import Link from "next/link";
import { redirect } from "next/navigation";
import { flows as t } from "@/lib/i18n/flows-en";
import { readViewer } from "@/lib/auth/viewer";
import { readBrandAssetFor, readDraftFor } from "@/lib/business/server";
import { BusinessApplicationForm } from "@/components/business-application-form";
import { BrandAssetPanel } from "@/components/brand-asset-panel";
export const dynamic="force-dynamic";

/**
 * The persisted, resumable Business application.
 *
 * Both gates are applied here AND independently on every API route the form
 * calls, so this page is a convenience for the person rather than the thing that
 * protects the data. Redirecting an unverified account keeps the journey honest
 * instead of showing a form whose every save would be refused.
 */
export default async function BusinessApplicationPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)redirect("/account");
  const draft=await readDraftFor(viewer.accountId);
  // The logo belongs to the company record, which only exists after submission,
  // so before that the panel says so rather than offering an upload with nothing
  // to attach it to.
  const brand=draft?.companyId
    ?await readBrandAssetFor(viewer.accountId,draft.companyId)
    :null;

  // A submitted application is no longer a form, so the page stops describing
  // itself as one rather than inviting somebody to come back and keep editing -
  // unless a reviewer has asked for changes, which reopens it on purpose.
  const submitted=draft?.submitted===true;
  const reopened=submitted&&draft?.editable===true;
  const lead=reopened?t.changesLead:submitted?t.submittedLead:t.applicationIntro;

  return <main className="flow-page flow-wide">
    <div className="page-kicker">{t.joinBusiness}</div>
    <h1>{t.applicationTitle}</h1>
    <p className="flow-intro">{lead}</p>
    {draft&&!submitted&&<p className="flow-message flow-success" role="status">{t.resumed}</p>}

    <BusinessApplicationForm initialDraft={draft}/>

    <BrandAssetPanel companyId={draft?.companyId??null} initial={brand}/>

    {/* The payment step exists in the journey but not in this slice. It is
        shown as a future step rather than as a control that would do nothing. */}
    <section className="flow-panel flow-future">
      <h2>{t.paymentLater}</h2>
      <p className="flow-note">{t.paymentLaterDesc}</p>
    </section>

    <p className="flow-note"><Link href="/join">{t.joinTitleNew}</Link></p>
  </main>;
}
