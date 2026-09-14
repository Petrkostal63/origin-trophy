import type { Metadata, Viewport } from "next";
import { InstallApp } from "@/components/install-app";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Origin Trophy — Sponsored Founding Board",
  description: "Explore the Origin Trophy pre-season: verified company participation and clearly disclosed sponsored visibility. Future competitive Games remain separate.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Origin Trophy", statusBarStyle: "black-translucent" },
  icons: { icon: "/brand/ot-mark.svg", shortcut: "/brand/ot-mark.svg", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor:"#080808" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        {children}
        <InstallApp />
        <SiteFooter />
      </body>
    </html>
  );
}
