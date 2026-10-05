import { supportInfoCopy } from "@/lib/i18n/support-info";
/** One explanation shared by general discovery and the bound recipient page. */
export function SupportExplanation({locale}:{locale:string}) {
  const copy=supportInfoCopy(locale);
  return <section className="support-explanation" style={{maxWidth:"70ch",marginBlock:"2rem",lineHeight:1.65}} aria-label={copy.title}>
    <p><strong>{copy.status}</strong></p>
    <p>{copy.intro}</p><p>{copy.rule}</p><p>{copy.limits}</p><p>{copy.readOnly}</p>
  </section>;
}
