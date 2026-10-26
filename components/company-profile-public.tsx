import type { PublicCompanyProfile } from "@/lib/business/profile";
import type { ProfileCopy } from "@/lib/i18n/profile-copy";

/**
 * The company's own words and links on its public page, plus its entry number
 * and date - the identity the independent evaluation recommended putting
 * first ("a number and a date nobody else will ever have"). Plain text only;
 * links leave the site as user-generated content.
 */
export function CompanyProfilePublic({profile,copy,locale,slug=null}:{profile:PublicCompanyProfile;copy:ProfileCopy;locale:string;
  /** When given, links go through /go/<slug>/<n> so the company sees how many visits its listing sends. */
  slug?:string|null}) {
  const {entry,whyHere,about,links}=profile;
  if(!entry&&!whyHere&&!about&&!links.length)return null;
  const date=entry?new Intl.DateTimeFormat(locale,{day:"numeric",month:"long",year:"numeric"}).format(entry.confirmedAt):"";
  return <section className="company-profile" aria-label={copy.whyHereLabel}>
    {entry&&<p className="company-entry">{(entry.foundingTen?copy.foundingEntry:copy.entry)
      .replace("{n}",new Intl.NumberFormat(locale).format(entry.ordinal)).replace("{date}",date)}</p>}
    {(whyHere||about||links.length>0)&&<p className="company-own-words">{copy.ownWords}</p>}
    {whyHere&&<blockquote className="company-why" dir="auto">„{whyHere}“</blockquote>}
    {about&&<div className="company-about" dir="auto">{about.split("\n\n").map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>}
    {links.length>0&&<ul className="company-links" aria-label={copy.linksLabel}>
      {links.map((link,index)=><li key={link.url}><a href={slug?`/go/${encodeURIComponent(slug)}/${index}`:link.url} rel="nofollow ugc noopener noreferrer" target="_blank">
        {copy.networks[link.network]} <span aria-hidden="true">↗</span></a></li>)}
    </ul>}
  </section>;
}
