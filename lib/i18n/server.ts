import { cache } from "react";
import { cookies, headers } from "next/headers";
import { chooseLocale } from "./locales";
import { catalogs } from "./catalogs";
import { flowsFor } from "./flows";
export const getLanguage = cache(async () => {
  const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
  const locale = chooseLocale(jar.get("ot-language")?.value, requestHeaders.get("accept-language") ?? "");
  return { locale, t: catalogs[locale], f: flowsFor(locale), dir: locale === "ar" ? "rtl" as const : "ltr" as const };
});
