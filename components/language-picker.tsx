"use client";
import { apiPost } from "@/lib/client/api";
import { useState } from "react";
import { Globe2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { locales, isLocale, type Locale } from "@/lib/i18n/locales";
export function LanguagePicker({ locale, label, persist=false }: { locale: Locale; label: string; persist?:boolean }) {
  const [pending, setPending] = useState(false);
  const [error,setError]=useState(false);
  return <><Select value={locale} disabled={pending} onValueChange={async value => {
    if (!isLocale(value) || value === locale) return;
    setPending(true);setError(false);
    if(persist) {
      const result=await apiPost("/api/account/locale",{locale:value});
      if(!result.ok) {setError(true);setPending(false);return;}
    }
    document.cookie = `ot-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    location.reload();
  }}>
    <SelectTrigger className="language-picker" aria-label={label}><Globe2 aria-hidden="true"/><SelectValue>{locales.find(([code])=>code===locale)?.[1]}</SelectValue></SelectTrigger>
    <SelectContent position="popper" align="end" className="language-menu">
      {locales.map(([code, name]) => <SelectItem key={code} value={code}><span lang={code} dir={code === "ar" ? "rtl" : "ltr"}>{name}</span></SelectItem>)}
    </SelectContent>
  </Select>{error&&<span lang="en" role="alert">Language could not be saved. Select it again to retry.</span>}</>;
}
