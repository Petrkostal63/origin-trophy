"use client";
import { useState } from "react";
import { Globe2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { locales, isLocale, type Locale } from "@/lib/i18n/locales";
import { apiPost } from "@/lib/client/api";
export function LanguagePicker({ locale, label, persist=false }: { locale: Locale; label: string; persist?: boolean }) {
  const [pending, setPending] = useState(false);
  return <Select value={locale} disabled={pending} onValueChange={async value => {
    if (!isLocale(value) || value === locale) return;
    setPending(true);
    document.cookie = `ot-language=${value}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    // The cookie controls this browser immediately. A signed-in account also
    // stores the preference so background transactional mail can snapshot the
    // same locale. A preference-write failure must never trap the UI: the
    // browser language still changes, while future account mail keeps the last
    // durable preference.
    if(persist)await apiPost("/api/auth/locale",{locale:value});
    location.reload();
  }}>
    <SelectTrigger className="language-picker" aria-label={label}><Globe2 aria-hidden="true"/><SelectValue>{locales.find(([code])=>code===locale)?.[1]}</SelectValue></SelectTrigger>
    <SelectContent position="popper" align="end" className="language-menu">
      {locales.map(([code, name]) => <SelectItem key={code} value={code}><span lang={code} dir={code === "ar" ? "rtl" : "ltr"}>{name}</span></SelectItem>)}
    </SelectContent>
  </Select>;
}
