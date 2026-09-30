import { SiteLink } from "@/components/site-link";
import { redirect } from "next/navigation";
import { getLanguage } from "@/lib/i18n/server";
import { businessFormFlows } from "@/lib/i18n/business-form-flows";
import { businessReviewFlows, businessReviewStateLabels } from "@/lib/i18n/business-review-flows";
import { authFlows } from "@/lib/i18n/auth-flows";
import { joinFlows } from "@/lib/i18n/join-flows";
import { readViewer } from "@/lib/auth/viewer";
import { readBrandAssetFor, readDraftFor, readPaymentStepFor } from "@/lib/business/server";
import { BusinessApplicationForm } from "@/components/business-application-form";
import { BrandAssetPanel } from "@/components/brand-asset-panel";
import { PaymentStepPanel } from "@/components/payment-step-panel";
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
  const [viewer,{locale, t:publicCopy}]=await Promise.all([readViewer(),getLanguage()]);
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)redirect("/account");
  const ui=businessFormFlows[locale];
  const review=businessReviewFlows[locale];
  const stateLabels=businessReviewStateLabels[locale];
  const system=authFlows[locale];
  const join=joinFlows[locale];
  const draft=await readDraftFor(viewer.accountId);
  // The logo belongs to the company record, which only exists after submission,
  // so before that the panel says so rather than offering an upload with nothing
  // to attach it to.
  const brand=draft?.companyId
    ?await readBrandAssetFor(viewer.accountId,draft.companyId)
    :null;
  // The payment step is the same shape: it belongs to the company record, and
  // whether it is unlocked is decided by the server from the accepted
  // application, the verified company and the live Business participant - never
  // inferred here from what the draft happens to say.
  const payment=draft?.companyId
    ?await readPaymentStepFor(viewer.accountId,draft.companyId)
    :null;

  // A submitted application is no longer a form, so the page stops describing
  // itself as one rather than inviting somebody to come back and keep editing -
  // unless a reviewer has asked for changes, which reopens it on purpose.
  const submitted=draft?.submitted===true;
  const reopened=submitted&&draft?.editable===true;
  const lead=reopened?ui.changesLead:submitted?ui.submittedLead:ui.applicationIntro;

  return <main className="flow-page flow-wide">
    <div className="page-kicker">{publicCopy.chooseBusiness}</div>
    <h1>{ui.applicationTitle}</h1>
    <p className="flow-intro">{lead}</p>
    {draft&&!submitted&&<p className="flow-message flow-success" role="status">{ui.resumed}</p>}

    <BusinessApplicationForm initialDraft={draft} ui={ui} review={review} stateLabels={stateLabels} system={system}/>

    <BrandAssetPanel companyId={draft?.companyId??null} initial={brand}/>

    {/* The payment step, reported from the server's own unlock decision. There
        is still no checkout in it: what this closes is the boundary, not P0.5,
        and the panel says exactly what is still missing rather than offering a
        control that would do nothing. */}
    <PaymentStepPanel companyId={draft?.companyId??null} payment={payment}/>

    <p className="flow-note"><SiteLink href="/join">{join.joinTitleNew}</SiteLink></p>
  </main>;
}
