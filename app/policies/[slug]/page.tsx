import { SiteLink } from "@/components/site-link";
import { notFound } from "next/navigation";
import { getLanguage } from "@/lib/i18n/server";
import { BUSINESS_PARTICIPATION_TERMS } from "@/lib/business/participation-terms";
import { LegalDocument } from "@/components/legal-document";
import { PRIVACY_CS, PRIVACY_EN } from "@/lib/legal/privacy";

/**
 * The policy surfaces.
 *
 * `/policies/terms` is no longer one of the drafts. It publishes the Business
 * participation terms that an applicant explicitly accepts at submission, and it
 * renders them from `lib/business/participation-terms.ts` - the same module the
 * submit panel reads the statement and the version from - so the document a
 * person is asked to accept is literally the document published here, at the
 * version recorded against their application.
 *
 * `/policies/privacy` is published too (lib/legal/privacy.ts, founder
 * decision of 2026-10-14, operator identity and retention filled in).
 *
 * Every OTHER page here stays a pre-launch draft, and says so, because it still
 * is one: the commercial disclosure page, the pre-season rules, the
 * refund/cancellation terms and the verification explanation are P0.11 work and
 * none of them has been written or reviewed. Marking them complete because a
 * neighbouring page became real is exactly the kind of quiet untruth this
 * repository is not allowed to tell.
 *
 * The participation terms are English-only, deliberately, for the reason the
 * onboarding flow copy is: the twenty-language catalogue is enforced key-for-key
 * and inventing nineteen translations of conditions people are asked to ACCEPT,
 * with no native reviewer, would be worse than one honest language. The terms
 * page renders only the canonical document; the old catalog `termsText` is not
 * a second statement of what applicants accept.
 *
 * Only the document itself is marked `lang="en" dir="ltr"`. The page around it -
 * `main` and the localized back link - keeps the visitor's locale and direction
 * from the root layout, so an Arabic visitor's link is not announced as English
 * and the English terms are not laid out right-to-left.
 */
export default async function PolicyPage({params}:{params:Promise<{slug:string}>}) {
  const [{slug},{t,locale}]=await Promise.all([params,getLanguage()]);

  // The privacy policy is published (lib/legal/privacy.ts): Czech, which
  // prevails, for Czech visitors and the English translation for everyone else.
  if(slug==="privacy") {
    const czech=locale==="cs";
    return <main className="inner-page policy-page">
      <SiteLink href="/" className="back-link">{t.back} · Origin Trophy</SiteLink>
      <LegalDocument source={czech?PRIVACY_CS:PRIVACY_EN} lang={czech?"cs":"en"}/>
    </main>;
  }

  if(slug==="terms") {
    const terms=BUSINESS_PARTICIPATION_TERMS;
    return <main className="inner-page policy-page">
      <SiteLink href="/" className="back-link">{t.back} · Origin Trophy</SiteLink>
      <div lang="en" dir="ltr">
        <p className="page-kicker">{terms.version}</p>
        <h1>{terms.title}</h1>
        <p>{terms.lead}</p>
        {terms.sections.map(section=><section key={section.id} id={section.id}>
          <h2>{section.heading}</h2>
          <ul className="policy-points">
            {section.points.map((point,index)=><li key={index}>{point}</li>)}
          </ul>
        </section>)}
        <section id="outside">
          <h2>{terms.outsideHeading}</h2>
          {terms.outsidePoints.map((point,index)=><p key={index}>{point}</p>)}
        </section>
      </div>
    </main>;
  }

  const documents:Record<string,{title:string;text:string[]}>={
    commercial:{title:t.commercial,text:[t.disclosure,t.adsText]},
    preseason:{title:t.preseason,text:[t.eligibilityText,t.disclosure,t.prices]},
    refunds:{title:t.refunds,text:[t.refundsText]},
    verification:{title:t.verification,text:[t.verificationText]},
  };
  const policy=documents[slug];if(!policy)notFound();
  return <main className="inner-page policy-page"><SiteLink href="/" className="back-link">{t.back} · Origin Trophy</SiteLink><p className="page-kicker">{t.draft}</p><h1>{policy.title}</h1><p>{t.draftDesc}</p>{policy.text.map((text,i)=><p key={i}>{text}</p>)}</main>;
}
