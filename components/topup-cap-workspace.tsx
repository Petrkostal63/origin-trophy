"use client";
import { useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { topupCapCopy } from "@/lib/i18n/topup-caps";
import type { CapCompany } from "@/lib/business/topup-cap";
import { TOPUP_CAP_EXCEPTION_MAX_CAP, TOPUP_CAP_EXCEPTION_MAX_HOURS, TOPUP_CAP_PAGE_LIMIT, TOPUP_DAILY_CAP } from "@/lib/business/topup-cap-limits";

export function TopupCapWorkspace({initial,locale}:{initial:CapCompany[]|null;locale:string}) {
  const t=topupCapCopy(locale);
  const [companies,setCompanies]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null);
  async function reload() {
    setBusy(true);setNotice(null);
    const result=await apiGet<{companies:CapCompany[]}>("/api/operator/topup-caps");
    if(result.ok&&Array.isArray(result.data?.companies))setCompanies(result.data.companies);
    else {setCompanies(null);setNotice({error:true,text:!result.ok&&(result.status===401||result.status===403)?t.forbidden:t.unavailable});}
    setBusy(false);
  }
  async function grant(company:CapCompany,form:{cap:number;hours:number;note:string;requestId:string}):Promise<boolean> {
    setBusy(true);setNotice(null);
    const result=await apiPost<{status:string}>("/api/operator/topup-caps/grant",{companyId:company.companyId,...form});
    if(result.ok&&(result.data?.status==="granted"||result.data?.status==="already_granted")){
      setNotice({error:false,text:result.data.status==="granted"?t.success:t.already});
      setBusy(false);
      await reload();
      return true;
    }
    const code=!result.ok?result.error:"";
    setNotice({error:true,text:code==="not_found"?t.notFound:code==="invalid_request"?t.invalid
      :!result.ok&&(result.status===401||result.status===403)?t.forbidden:t.generic});
    // A lost permission must not leave actionable controls behind.
    if(!result.ok&&(result.status===401||result.status===403||result.status===404))setCompanies(null);
    setBusy(false);
    return false;
  }
  return <section aria-busy={busy} lang={locale==="cs"?"cs":"en"} dir="ltr">
    {locale!=="cs"&&locale!=="en"&&<p lang="en" className="flow-note">{t.fallback}</p>}
    <p>{t.scope}</p>
    <button type="button" className="flow-primary" disabled={busy} onClick={()=>void reload()}>{busy?t.loading:t.reload}</button>
    {notice&&<p className={"flow-message "+(notice.error?"flow-error":"flow-success")} role={notice.error?"alert":"status"}>{notice.text}</p>}
    {companies!==null&&companies.length>=TOPUP_CAP_PAGE_LIMIT&&<p className="flow-note" role="status">{t.truncated.replace("{n}",String(TOPUP_CAP_PAGE_LIMIT))}</p>}
    {companies===null?<p role="status">{t.unavailable}</p>:companies.length===0?<p role="status">{t.empty}</p>
      :companies.map(company=><CapCard key={company.companyId} company={company} locale={locale} busy={busy} onGrant={grant}/>)}
  </section>;
}

function CapCard({company,locale,busy,onGrant}:{company:CapCompany;locale:string;busy:boolean;
  onGrant:(company:CapCompany,form:{cap:number;hours:number;note:string;requestId:string})=>Promise<boolean>}) {
  const t=topupCapCopy(locale);
  const [cap,setCap]=useState(String(Math.min(TOPUP_CAP_EXCEPTION_MAX_CAP,Math.max(TOPUP_DAILY_CAP+1,company.cap+1))));
  const [hours,setHours]=useState("24");
  const [note,setNote]=useState("");
  // One key per submission attempt: a retry of the same click repeats it, and the server records the grant once.
  const [requestId,setRequestId]=useState(()=>crypto.randomUUID());
  const facts:[string,string][]=[[t.domain,company.domain],[t.used,String(company.used)],
    [t.cap,company.used>=company.cap?`${company.cap} (${t.atCap})`:String(company.cap)],
    [t.exception,company.exceptionEndsAt===null?t.none:new Date(company.exceptionEndsAt).toISOString()]];
  const capNumber=Number(cap),hoursNumber=Number(hours);
  const valid=Number.isInteger(capNumber)&&capNumber>TOPUP_DAILY_CAP&&capNumber<=TOPUP_CAP_EXCEPTION_MAX_CAP
    &&Number.isInteger(hoursNumber)&&hoursNumber>=1&&hoursNumber<=TOPUP_CAP_EXCEPTION_MAX_HOURS&&note.trim().length>0;
  return <article className="flow-panel">
    <h2>{company.companyName}</h2>
    <dl className="account-facts">{facts.map(([label,value])=><div key={label}>
      <dt>{label}</dt><dd style={{overflowWrap:"anywhere"}}>{value}</dd></div>)}</dl>
    <form onSubmit={event=>event.preventDefault()}>
      <fieldset disabled={busy} style={{border:0,padding:0}}>
        <label>{t.newCap}<input type="number" inputMode="numeric" min={TOPUP_DAILY_CAP+1} max={TOPUP_CAP_EXCEPTION_MAX_CAP} step={1}
          value={cap} onChange={event=>setCap(event.target.value)} required/></label>
        <label>{t.hours}<input type="number" inputMode="numeric" min={1} max={TOPUP_CAP_EXCEPTION_MAX_HOURS} step={1}
          value={hours} onChange={event=>setHours(event.target.value)} required/></label>
        <label>{t.note}<textarea value={note} onChange={event=>setNote(event.target.value)} required maxLength={2000} rows={3}
          aria-describedby={"topup-cap-note-"+company.companyId}/></label>
        <p className="flow-note" id={"topup-cap-note-"+company.companyId}>{t.noteHelp}</p>
        <div className="flow-actions">
          <button type="button" disabled={!valid} onClick={async()=>{
            if(await onGrant(company,{cap:capNumber,hours:hoursNumber,note,requestId}))setRequestId(crypto.randomUUID());
          }}>{busy?t.working:t.grant}</button>
        </div>
      </fieldset>
    </form>
  </article>;
}
