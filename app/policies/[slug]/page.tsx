import Link from "next/link";
import { notFound } from "next/navigation";
import { getLanguage } from "@/lib/i18n/server";
export default async function PolicyPage({params}:{params:Promise<{slug:string}>}) {
  const [{slug},{t}]=await Promise.all([params,getLanguage()]);
  const documents:Record<string,{title:string;text:string[]}>={
    terms:{title:t.terms,text:[t.termsText]},
    privacy:{title:t.privacy,text:[t.privacyText]},
    commercial:{title:t.commercial,text:[t.disclosure,t.adsText]},
    preseason:{title:t.preseason,text:[t.eligibilityText,t.disclosure,t.prices]},
    refunds:{title:t.refunds,text:[t.refundsText]},
    verification:{title:t.verification,text:[t.verificationText]},
  };
  const policy=documents[slug];if(!policy)notFound();
  return <main className="inner-page policy-page"><Link href="/" className="back-link">{t.back} · Origin Trophy</Link><p className="page-kicker">{t.draft}</p><h1>{policy.title}</h1><p>{t.draftDesc}</p>{policy.text.map((text,i)=><p key={i}>{text}</p>)}</main>;
}
