import { SiteLink } from "@/components/site-link";
import { notFound } from "next/navigation";
import { getLanguage } from "@/lib/i18n/server";
import { BUSINESS_PARTICIPATION_TERMS } from "@/lib/business/participation-terms";
import { LegalDocument } from "@/components/legal-document";
import { PRIVACY_CS, PRIVACY_EN } from "@/lib/legal/privacy";
import { isPolicySlug, policySource } from "@/lib/legal/policies";
import { legalTranslation, termsTranslation } from "@/lib/legal/translated";

/**
 * The policy surfaces.
 *
 * `/policies/terms` publishes the Business participation terms that an
 * applicant explicitly accepts at submission, rendered from
 * `lib/business/participation-terms.ts` - the same module the submit panel
 * reads the statement and the version from - so the document a person is asked
 * to accept is literally the document published here, at the version recorded
 * against their application.
 *
 * `/policies/privacy` (lib/legal/privacy.ts, founder decision of 2026-10-14)
 * and the commercial disclosure, the pre-season rules, the refund/cancellation
 * terms and the verification explanation (lib/legal/policies.ts, founder
 * decision of 2026-10-15, no lawyer review) are published too.
 *
 * Every document is shown in the visitor's language (founder decision
 * 2026-10-25), but only the originals bind: Czech and English for the privacy
 * policy and the four policies, with Czech prevailing, and English alone for
 * the participation terms. A translation therefore always carries a notice
 * saying so and a link to the binding text (`?original=1`), which shows the
 * original - Czech for Czech visitors where one exists, English otherwise.
 *
 * The page around the document keeps the visitor's locale and direction from
 * the root layout; the document carries its own `lang` and `dir`.
 */
export default async function PolicyPage({params,searchParams}:{params:Promise<{slug:string}>;searchParams?:Promise<{original?:string}>}) {
  const [{slug},{t,locale},{original}]=await Promise.all([params,getLanguage(),searchParams??Promise.resolve({} as {original?:string})]);
  const showOriginal=original==="1";
  const back=<SiteLink href="/" className="back-link">{t.back} · Origin Trophy</SiteLink>;
  const notice=(text:string,label:string)=><p className="legal-translation-notice" role="note">
    {text} <SiteLink href={`/policies/${slug}?original=1`}>{label}</SiteLink>
  </p>;
  const direction=locale==="ar"?"rtl":"ltr";

  if(slug==="terms") {
    const english=BUSINESS_PARTICIPATION_TERMS;
    const translated=showOriginal?null:termsTranslation(locale);
    const terms=translated?.terms??english;
    return <main className="inner-page policy-page">
      {back}
      {translated&&notice(translated.termsNotice,translated.original)}
      <div lang={translated?locale:"en"} dir={translated?direction:"ltr"}>
        <p className="page-kicker">{english.version}</p>
        <h1>{terms.title}</h1>
        <p>{terms.lead}</p>
        {terms.sections.map((section,index)=><section key={english.sections[index].id} id={english.sections[index].id}>
          <h2>{section.heading}</h2>
          <ul className="policy-points">
            {section.points.map((point,at)=><li key={at}>{point}</li>)}
          </ul>
        </section>)}
        <section id="outside">
          <h2>{terms.outsideHeading}</h2>
          {terms.outsidePoints.map((point,at)=><p key={at}>{point}</p>)}
        </section>
      </div>
    </main>;
  }

  const translated=showOriginal?null:legalTranslation(locale);
  if(slug==="privacy") {
    const czech=locale==="cs";
    return <main className="inner-page policy-page">
      {back}
      {translated&&notice(translated.notice,translated.original)}
      {translated
        ?<LegalDocument source={translated.privacy} lang={locale} dir={direction}/>
        :<LegalDocument source={czech?PRIVACY_CS:PRIVACY_EN} lang={czech?"cs":"en"}/>}
    </main>;
  }

  if(!isPolicySlug(slug))notFound();
  const {source,lang}=policySource(slug,locale);
  return <main className="inner-page policy-page">
    {back}
    {translated&&notice(translated.notice,translated.original)}
    {translated
      ?<LegalDocument source={translated.policies[slug]} lang={locale} dir={direction}/>
      :<LegalDocument source={source} lang={lang}/>}
  </main>;
}
