"use client";

import { SiteLink } from "@/components/site-link";
import { fallbackCopy } from "@/lib/i18n/fallback-pages";

/** A page that failed to render: said plainly, in the page's language, with a retry. */
export default function ErrorPage({reset}:{error:Error;reset:()=>void}) {
  const locale=typeof document==="undefined"?"en":document.documentElement.lang;
  const copy=fallbackCopy(locale);
  return <main className="inner-page" role="alert">
    <h1>{copy.errorTitle}</h1>
    <p>{copy.errorBody}</p>
    <p><button type="button" className="nav-cta" onClick={reset}>{copy.retry}</button>{" "}<SiteLink className="back-link" href="/">{copy.home}</SiteLink></p>
  </main>;
}
