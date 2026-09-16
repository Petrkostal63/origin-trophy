import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
export default async function GamesPage() {
  const {t}=await getLanguage();
  return <main className="games-page"><Link href="/" className="back-link">{t.back} · Origin Trophy</Link><div className="games-hero"><span>{t.next}</span><h1>{t.gamesTitle}</h1><p>{t.gamesDesc}</p><p>{t.gamesRule}</p></div></main>;
}
