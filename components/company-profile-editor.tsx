"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { SiteLink } from "@/components/site-link";
import { MAX_ABOUT, MAX_LINKS, MAX_WHY_HERE, NETWORKS, type CompanyProfile, type Network } from "@/lib/business/profile";
import type { ProfileCopy } from "@/lib/i18n/profile-copy";

type Row={network:Network;url:string};
type State={kind:"idle"}|{kind:"saving"}|{kind:"saved"}|{kind:"error";message:string};

/**
 * The company's own profile editor (lib/business/profile.ts): why it is here,
 * a description and its links. The server validates and authorizes every save;
 * this only helps the person get it right first time.
 */
export function CompanyProfileEditor({companyId,slug,initial,verified,copy}:{companyId:string;slug:string|null;
  initial:CompanyProfile;verified:boolean;copy:ProfileCopy}) {
  const [whyHere,setWhyHere]=useState(initial.whyHere);
  const [about,setAbout]=useState(initial.about);
  const [rows,setRows]=useState<Row[]>(initial.links.length?initial.links:[{network:"website",url:""}]);
  const [state,setState]=useState<State>({kind:"idle"});
  if(!verified)return <section className="flow-panel profile-editor"><h2>{copy.editorTitle}</h2><p className="flow-note">{copy.notYet}</p></section>;
  const update=(index:number,change:Partial<Row>)=>setRows(current=>current.map((row,i)=>i===index?{...row,...change}:row));
  async function save(event:React.FormEvent) {
    event.preventDefault();
    setState({kind:"saving"});
    const result=await apiPost<{status:string}>("/api/business/profile",{companyId,whyHere,about,
      links:rows.filter(row=>row.url.trim()!=="")});
    if(result.ok){setState({kind:"saved"});return;}
    const reason=(result as {reason?:string}).reason;
    setState({kind:"error",message:(reason&&copy.rejected[reason])||copy.failed});
  }
  const saving=state.kind==="saving";
  return <section className="flow-panel profile-editor" aria-labelledby="profile-editor-title">
    <h2 id="profile-editor-title">{copy.editorTitle}</h2>
    <p className="flow-note">{copy.editorIntro}</p>
    <form className="flow-form" onSubmit={save} noValidate>
      <label className="flow-field"><span>{copy.whyHere}</span>
        <input value={whyHere} maxLength={MAX_WHY_HERE} disabled={saving} onChange={event=>setWhyHere(event.target.value)}/>
        <small>{copy.whyHereHint} ({whyHere.length}/{MAX_WHY_HERE})</small></label>
      <label className="flow-field"><span>{copy.about}</span>
        <textarea value={about} rows={6} maxLength={MAX_ABOUT} disabled={saving} onChange={event=>setAbout(event.target.value)}/>
        <small>{copy.aboutHint} ({about.length}/{MAX_ABOUT})</small></label>
      <fieldset className="profile-links" disabled={saving}>
        <legend>{copy.links}</legend>
        <p className="flow-note">{copy.linksHint}</p>
        {rows.map((row,index)=><div className="profile-link-row" key={index}>
          <select aria-label={copy.network} value={row.network} onChange={event=>update(index,{network:event.target.value as Network})}>
            {NETWORKS.map(network=><option key={network} value={network}>{copy.networks[network]}</option>)}
          </select>
          <input aria-label={copy.url} type="url" inputMode="url" placeholder="https://" value={row.url}
            onChange={event=>update(index,{url:event.target.value})}/>
          <button type="button" className="flow-secondary" onClick={()=>setRows(current=>current.filter((_,i)=>i!==index))}>{copy.remove}</button>
        </div>)}
        {rows.length<MAX_LINKS&&<button type="button" className="flow-secondary"
          onClick={()=>setRows(current=>[...current,{network:"linkedin",url:""}])}>{copy.addLink}</button>}
      </fieldset>
      {state.kind==="error"&&<p className="flow-message flow-error" role="alert">{state.message}</p>}
      {state.kind==="saved"&&<p className="flow-message flow-success" role="status">{slug?copy.saved:copy.savedPending}</p>}
      <div className="flow-actions">
        <button type="submit" className="flow-primary" disabled={saving}>{saving?copy.saving:copy.save}</button>
        {slug&&<SiteLink href={`/companies/${encodeURIComponent(slug)}`}>{copy.view} ↗</SiteLink>}
      </div>
    </form>
  </section>;
}
