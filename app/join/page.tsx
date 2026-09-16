import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
export default async function JoinPage() {
  const {t}=await getLanguage();
  return <main className="join-page"><div className="page-kicker">{t.chapter}</div><div className="join-grid"><section><h1>{t.joinTitle}</h1><p className="profile-summary">{t.joinDesc}</p></section><ol className="process-list">{[[t.step1,t.step1Desc],[t.step2,t.step2Desc],[t.step3,t.step3Desc]].map(([title,text],i)=><li key={title}><span>0{i+1}</span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ol></div><div className="application-state"><div><strong>{t.closed}</strong></div><p>{t.closedDesc}</p><Link href="/policies/preseason">{t.preseason} ↗</Link></div><p className="profile-summary">{t.prices}</p></main>;
}
