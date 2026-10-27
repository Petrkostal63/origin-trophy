import { CursorGlow } from "@/components/cursor-glow";
import type { Metadata, Viewport } from "next";
import { InstallApp } from "@/components/install-app";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteSky } from "@/components/site-sky";
import { experienceLabels } from "@/lib/i18n/experience";
import { getLanguage } from "@/lib/i18n/server";
import { sharedMetadata } from "@/lib/i18n/metadata";
import { headers } from "next/headers";
import "./globals.css";
import "./prestige.css";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata> {
  const [{t},requestHeaders]=await Promise.all([getLanguage(),headers()]);
  // Link previews need absolute image URLs on the host that served the page
  // (production, preview or local), or the networks cannot fetch them.
  const host=requestHeaders.get("host")??"origintrophy.com";
  const local=/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return {
    metadataBase:new URL(`${local?"http":"https"}://${host}`),
    // Shared pages name neither world; the companies' and the individuals'
    // pages each set their own (lib/i18n/metadata.ts).
    ...sharedMetadata(t),
    other:{google:"notranslate"},
    manifest:"/manifest.webmanifest",
    appleWebApp:{capable:true,title:"Origin Trophy",statusBarStyle:"black-translucent"},
    // The tab's own drawing of the mark (public/brand/ot-favicon.svg), with
    // favicon.ico for browsers that take no SVG icon. The ".ico" declares a
    // size, and there is no unsized "shortcut icon", so that browsers which
    // do take SVG keep choosing the SVG.
    icons:{icon:[{url:"/favicon.ico",sizes:"32x32"},{url:"/brand/ot-favicon.svg",type:"image/svg+xml"}],apple:"/icons/apple-touch-icon.png"},
  };
}
export const viewport:Viewport={themeColor:"#080808"};
export default async function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  const {locale,dir,t}=await getLanguage();
  const experience=experienceLabels(locale);
  return <html lang={locale} dir={dir}><body><a className="skip-link" href="#content">{t.skipToContent}</a><SiteSky pause={experience.pause} resume={experience.resume}/><SiteHeader/><div id="content" tabIndex={-1}>{children}</div><CursorGlow/><InstallApp labels={{install:t.install,installDesc:t.installDesc,ios:t.ios,installed:t.installed,installLater:t.installLater}}/><SiteFooter/></body></html>;
}
