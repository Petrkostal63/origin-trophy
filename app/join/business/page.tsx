import { SiteLink } from "@/components/site-link";
import { redirect } from "next/navigation";
import { getLanguage } from "@/lib/i18n/server";
import { readRankFor } from "@/lib/business/rank-server";
import { passGap } from "@/lib/rankings/view";
import { revealCopy } from "@/lib/i18n/rank-reveal";
import { RankReveal } from "@/components/rank-reveal";
import { readViewer } from "@/lib/auth/viewer";
import { readCompanyProfileFor, readOutboundFor } from "@/lib/business/server";
import { profileCopy } from "@/lib/i18n/profile-copy";
import { CompanyProfileEditor } from "@/components/company-profile-editor";
import { readBrandAssetFor, readDraftFor, readEntryQuoteFor, readPaymentStepFor, readTopupQuoteFor } from "@/lib/business/server";
import { TopupPanel } from "@/components/topup-panel";
import { BusinessApplicationForm } from "@/components/business-application-form";
import { BrandAssetPanel } from "@/components/brand-asset-panel";
import { PaymentStepPanel, paymentReturnOf } from "@/components/payment-step-panel";
export const dynamic="force-dynamic";

/**
 * The persisted, resumable Business application.
 *
 * Both gates are applied here AND independently on every API route the form
 * calls, so this page is a convenience for the person rather than the thing that
 * protects the data. Redirecting an unverified account keeps the journey honest
 * instead of showing a form whose every save would be refused.
 */
export default async function BusinessApplicationPage({searchParams}:{searchParams:Promise<{payment?:string}>}) {
  const [viewer,{f:t,t:site,locale}]=await Promise.all([readViewer(),getLanguage()]);
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)redirect("/account");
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
  // The entry price, quoted by the server only once the step is open; and what
  // coming back from the provider's page means - it is never a confirmation.
  const quote=draft?.companyId&&payment?.unlocked
    ?await readEntryQuoteFor(viewer.accountId,draft.companyId)
    :null;
  // The top-up terms are quoted only after an entry is confirmed; the panel
  // says plainly when there is nothing to add to yet.
  const topup=draft?.companyId&&payment?.unlocked
    ?await readTopupQuoteFor(viewer.accountId,draft.companyId)
    :null;
  const returned=paymentReturnOf((await searchParams).payment);
  // Once the entry is confirmed, where the company now stands - for the reveal.
  const rank=draft?.companyId&&payment?.unlocked?await readRankFor(draft.companyId):null;
  const ownName=rank?.rows.find(row=>row.own)?.name??null;
  // The company's own public profile, once it is approved (lib/business/profile.ts).
  const profile=draft?.companyId?await readCompanyProfileFor(viewer.accountId,draft.companyId):null;
  const outbound=profile?.listed&&draft?.companyId?await readOutboundFor(draft.companyId):null;

  // A submitted application is no longer a form, so the page stops describing
  // itself as one rather than inviting somebody to come back and keep editing -
  // unless a reviewer has asked for changes, which reopens it on purpose.
  const submitted=draft?.submitted===true;
  const reopened=submitted&&draft?.editable===true;
  // Once a reviewer approves, "waiting to be reviewed" is no longer true: the
  // lead says what the server's own unlock decision says (found by the local
  // end-to-end run of 2026-10-14).
  const approved=submitted&&payment?.unlocked===true;
  const lead=reopened?t.changesLead:approved?t.paymentUnlockedIntro:submitted?t.submittedLead:t.applicationIntro;

  return <main className="flow-page flow-wide">
    <div className="page-kicker">{t.joinBusiness}</div>
    <h1>{t.applicationTitle}</h1>
    <p className="flow-intro">{lead}</p>
    {draft&&!submitted&&<p className="flow-message flow-success" role="status">{t.resumed}</p>}

    <BusinessApplicationForm initialDraft={draft} messages={t}/>

    <BrandAssetPanel companyId={draft?.companyId??null} initial={brand} messages={t}/>

    {profile?.listed&&draft?.companyId&&outbound!==null&&<p className="flow-note outbound-visits">
      {profileCopy(locale).outboundVisits.replace("{n}",new Intl.NumberFormat(locale).format(outbound))}</p>}
    {profile&&draft?.companyId&&<CompanyProfileEditor companyId={draft.companyId} slug={profile.listed?profile.slug:null} initial={profile.profile}
      verified={profile.verified} copy={profileCopy(locale)}/>}

    {/* The payment step, reported from the server's own unlock decision, with
        the test-mode checkout when the server says it may open, and plainly
        what is still missing when it may not. */}
    <PaymentStepPanel companyId={draft?.companyId??null} payment={payment} quote={quote} returned={returned} messages={t} czech={locale==="cs"}/>
    {rank&&ownName&&draft?.companyId&&<RankReveal companyId={draft.companyId} companyName={ownName} rank={rank} copy={revealCopy(locale)} locale={locale}
      share={profile?.slug&&!rank.test?{path:`/companies/${encodeURIComponent(profile.slug)}`,
        card:`/api/share/${encodeURIComponent(profile.slug)}?moment=auto`,
        text:`${ownName} · ${site.position} #${rank.rank} · Origin Trophy`,
        copy:{share:site.share,copy:site.copyLink,copied:site.linkCopied,newTab:site.newTab}}:null}/>}

    <TopupPanel companyId={draft?.companyId??null} payment={payment} quote={topup} returned={returned} messages={t} czech={locale==="cs"} pass={(()=>{const own=rank?.rows.find(row=>row.own);const gap=own?passGap(rank?.rows.find(row=>row.rank===own.rank-1),own):null;
      return own&&gap!==null?{rank:own.rank-1,minor:gap}:null;})()}/>

    <p className="flow-note"><SiteLink href="/join">{t.joinTitleNew}</SiteLink></p>
  </main>;
}
