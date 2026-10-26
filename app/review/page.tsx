import { notFound, redirect } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { readReviewerQueueFor } from "@/lib/business/reviewer-server";
import { getLanguage } from "@/lib/i18n/server";
import { reviewCopy } from "@/lib/i18n/review";
import { overviewCopy } from "@/lib/i18n/overview";
import { SiteLink } from "@/components/site-link";
import { BusinessReviewWorkspace } from "@/components/business-review-workspace";
import { BrandAssetReview } from "@/components/brand-asset-review";
import { PersonProfileReview } from "@/components/person-profile-review";
import { PersonPortraitReview } from "@/components/person-portrait-review";
export const dynamic="force-dynamic";
export default async function ReviewPage() {
  const viewer=await readViewer();
  if(!viewer)redirect("/sign-in");
  if(!viewer.emailVerified)notFound();
  const [queue,{locale}]=await Promise.all([readReviewerQueueFor(viewer.accountId),getLanguage()]);
  if(queue.state==="forbidden")notFound();
  return <main className="flow-page flow-wide" lang={locale} dir={locale==="ar"?"rtl":"ltr"}>
    <h1>{reviewCopy(locale).title}</h1>
    <p className="flow-intro"><SiteLink href="/review/overview">{overviewCopy(locale).title}</SiteLink></p>
    <BusinessReviewWorkspace initial={queue.state==="ok"?queue.applications:null} locale={locale}/>
    <BrandAssetReview locale={locale}/>
    <PersonProfileReview locale={locale}/>
    <PersonPortraitReview locale={locale}/>
  </main>;
}
