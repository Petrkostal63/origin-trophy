"use client";
import { useMemo, useState } from "react";
import { apiPost } from "@/lib/client/api";
import { personProfileCopy } from "@/lib/i18n/person-profile";
import { COUNTRY_CENTERS } from "@/lib/country-centers";
import { PERSON_CATEGORIES, type PersonProfile } from "@/lib/people/profile-shared";

/**
 * A person's entry under their reserved name (lib/people/profile.ts). The
 * server decides and records; the form only shows what it answered.
 */
export function PersonProfileForm({locale,initial}:{locale:string;initial:PersonProfile|null}) {
  const {copy,lang}=personProfileCopy(locale);
  const [profile,setProfile]=useState(initial);
  const [editing,setEditing]=useState(!initial);
  const [country,setCountry]=useState(initial?.country??"");
  const [category,setCategory]=useState<string>(initial?.category??"");
  const [adult,setAdult]=useState(false);
  const [self,setSelf]=useState(false);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const countries=useMemo(()=>{
    let names:Intl.DisplayNames|null=null;
    try { names=new Intl.DisplayNames([locale],{type:"region"}); } catch { names=null; }
    return Object.keys(COUNTRY_CENTERS).map(code=>({code,name:names?.of(code)??code})).sort((a,b)=>a.name.localeCompare(b.name,locale));
  },[locale]);

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    setWorking(true);setError(null);
    const result=await apiPost<{profile:PersonProfile}>("/api/people/profile",{country,category,adult,self});
    setWorking(false);
    if(result.ok){setProfile(result.data.profile);setEditing(false);return;}
    const known=["adult_required","self_required","invalid_request","approved_locked"] as const;
    const code=known.find(k=>k===result.error);
    setError(code?copy[code]:copy.failed);
  }

  return <section className="reservation-card person-profile" lang={lang} aria-labelledby="person-profile-title">
    <h2 id="person-profile-title">{copy.title}</h2>
    {profile&&!editing?<>
      <p role="status">{copy.states[profile.state]}</p>
      {profile.reviewReason&&<p><strong>{copy.reason}:</strong> {profile.reviewReason}</p>}
      {profile.state!=="approved"&&<button type="button" className="flow-primary-link" onClick={()=>setEditing(true)}>{copy.edit}</button>}
    </>:<form className="flow-form" onSubmit={submit} noValidate>
      <p className="flow-intro">{copy.lead}</p>
      <label className="flow-field"><span>{copy.country}</span>
        <select value={country} onChange={e=>setCountry(e.target.value)} disabled={working} required>
          <option value="">{copy.choose}</option>
          {countries.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}
        </select></label>
      <label className="flow-field"><span>{copy.category}</span>
        <select value={category} onChange={e=>setCategory(e.target.value)} disabled={working} required>
          <option value="">{copy.choose}</option>
          {PERSON_CATEGORIES.map(c=><option key={c} value={c}>{copy.categories[c]}</option>)}
        </select></label>
      <label className="flow-check"><input type="checkbox" checked={adult} disabled={working} onChange={e=>setAdult(e.target.checked)}/><span>{copy.adult}</span></label>
      <label className="flow-check"><input type="checkbox" checked={self} disabled={working} onChange={e=>setSelf(e.target.checked)}/><span>{copy.self}</span></label>
      <p className="flow-note">{copy.famous}</p>
      {error&&<p className="flow-message flow-error" role="alert">{error}</p>}
      <button type="submit" className="nav-cta" disabled={working}>{working?copy.sending:copy.submit}</button>
    </form>}
  </section>;
}
