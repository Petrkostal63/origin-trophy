import { CursorGlow } from "@/components/cursor-glow";
import type { Metadata, Viewport } from "next";
import { InstallApp } from "@/components/install-app";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getLanguage } from "@/lib/i18n/server";
import "./globals.css";
import "./prestige.css";
export const dynamic="force-dynamic";
export async function generateMetadata():Promise<Metadata> {
  const {t}=await getLanguage();
  return {
    title:"Origin Trophy — "+t.board, description:t.hero,
    other:{google:"notranslate"},
    manifest:"/manifest.webmanifest",
    appleWebApp:{capable:true,title:"Origin Trophy",statusBarStyle:"black-translucent"},
    icons:{icon:"/brand/ot-icon.svg",shortcut:"/brand/ot-icon.svg",apple:"/icons/apple-touch-icon.png"},
  };
}
export const viewport:Viewport={themeColor:"#080808"};
export default async function RootLayout({children}:Readonly<{children:React.ReactNode}>) {
  const {locale,dir,t}=await getLanguage();
  return <html lang={locale} dir={dir}><body><SiteHeader/>{children}<CursorGlow/><InstallApp labels={{install:t.install,installDesc:t.installDesc,ios:t.ios,installed:t.installed,installLater:t.installLater}}/><SiteFooter/></body></html>;
}
