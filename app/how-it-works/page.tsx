import type { Metadata } from "next";
import { SiteLink } from "@/components/site-link";
import { getLanguage } from "@/lib/i18n/server";
import { howCopy } from "@/lib/i18n/how-it-works";

export async function generateMetadata():Promise<Metadata> {
  const {locale}=await getLanguage();
  const {copy}=howCopy(locale);
  return {title:`${copy.kicker} · Origin Trophy`,description:copy.lede};
}

/**
 * The house rules where everyone can see them (founder request, 2026-10-15):
 * the principles, the company steps and the individuals' points, each a rule
 * the product already enforces. Linked from the header and the footer.
 */
export default async function HowItWorksPage() {
  const {locale}=await getLanguage();
  const {copy,lang}=howCopy(locale);
  const two=new Intl.NumberFormat(locale,{minimumIntegerDigits:2});
  return <main className="inner-page how-page" lang={lang} dir={lang==="en"&&locale!=="en"?"ltr":undefined}>
    <section className="how-hero">
      <p className="page-kicker">{copy.kicker}</p>
      <h1>{copy.title}</h1>
      <p className="how-lede">{copy.lede}</p>
    </section>

    <section className="how-section" aria-labelledby="how-principles">
      <h2 id="how-principles">{copy.principlesTitle}</h2>
      <ol className="how-principles">
        {copy.principles.map((item,index)=><li key={item.title}>
          <span className="how-number" aria-hidden="true">{two.format(index+1)}</span>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </li>)}
      </ol>
    </section>

    <section className="how-section" aria-labelledby="how-companies">
      <h2 id="how-companies">{copy.companiesTitle}</h2>
      <ol className="how-steps">
        {copy.companySteps.map((step,index)=><li key={step.title}>
          <span className="how-number" aria-hidden="true">{two.format(index+1)}</span>
          <h3>{step.title}</h3>
          <p>{step.text}</p>
        </li>)}
      </ol>
      <p><SiteLink href="/join" className="nav-cta">{copy.companySteps[0].title} ↗</SiteLink></p>
    </section>

    <section className="how-section" aria-labelledby="how-people">
      <h2 id="how-people">{copy.peopleTitle}</h2>
      <ul className="how-points">{copy.peoplePoints.map(point=><li key={point}>{point}</li>)}</ul>
      <p><SiteLink href="/people/reserve" className="nav-cta">{copy.peopleTitle} ↗</SiteLink></p>
    </section>

    <section className="how-section how-more" aria-labelledby="how-more">
      <h2 id="how-more">{copy.moreTitle}</h2>
      <ul>
        <li><SiteLink href="/policies/terms">{copy.terms}</SiteLink></li>
        <li><SiteLink href="/policies/privacy">{copy.privacy}</SiteLink></li>
        <li><SiteLink href="/support">{copy.support}</SiteLink></li>
        <li><SiteLink href="/policies/commercial">{copy.commercial}</SiteLink></li>
      </ul>
      <p className="how-contact">{copy.contact}</p>
    </section>
  </main>;
}
