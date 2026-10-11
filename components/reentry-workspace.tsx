"use client";
import { useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { reentryCopy } from "@/lib/i18n/reentry";
import { formatEuro } from "@/lib/money";
import type { BlockedCompany } from "@/lib/business/reentry";
import { BLOCKED_PAGE_LIMIT } from "@/lib/business/reentry-limits";

export function ReentryWorkspace({initial,locale}:{initial:BlockedCompany[]|null;locale:string}) {
  const t=reentryCopy(locale);
  const [companies,setCompanies]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null);
  async function reload() {
    setBusy(true);setNotice(null);
    const result=await apiGet<{companies:BlockedCompany[]}>("/api/operator/reentry");
    if(result.ok&&Array.isArray(result.data?.companies))setCompanies(result.data.companies);
    else {setCompanies(null);setNotice({error:true,text:!result.ok&&(result.status===401||result.status===403)?t.forbidden:t.unavailable});}
    setBusy(false);
  }
  async function approve(company:BlockedCompany,note:string) {
    setBusy(true);setNotice(null);
    const result=await apiPost<{status:string}>("/api/operator/reentry/approve",
      {companyId:company.companyId,disputeOrderId:company.disputeOrderId,note});
    if(result.ok&&(result.data?.status==="approved"||result.data?.status==="already_approved")){
      setCompanies(current=>current?.filter(item=>item.disputeOrderId!==company.disputeOrderId)??null);
      setNotice({error:false,text:result.data.status==="approved"?t.success:t.already});
    } else {
      const code=!result.ok?result.error:"";
      setNotice({error:true,text:code==="not_found"?t.notFound:code==="invalid_request"?t.invalid
        :!result.ok&&(result.status===401||result.status===403)?t.forbidden:t.generic});
      // A lost permission or a settled dispute must not leave actionable controls behind.
      if(!result.ok&&(result.status===401||result.status===403||result.status===404))setCompanies(null);
    }
    setBusy(false);
  }
  return <section aria-busy={busy} lang={locale==="cs"?"cs":"en"} dir="ltr">
    {locale!=="cs"&&locale!=="en"&&<p lang="en" className="flow-note">{t.fallback}</p>}
    <p>{t.scope}</p>
    <button type="button" className="flow-primary" disabled={busy} onClick={()=>void reload()}>{busy?t.loading:t.reload}</button>
    {notice&&<p className={"flow-message "+(notice.error?"flow-error":"flow-success")} role={notice.error?"alert":"status"}>{notice.text}</p>}
    {companies!==null&&companies.length>=BLOCKED_PAGE_LIMIT&&<p className="flow-note" role="status">{t.truncated.replace("{n}",String(BLOCKED_PAGE_LIMIT))}</p>}
    {companies===null?<p role="status">{t.unavailable}</p>:companies.length===0?<p role="status">{t.empty}</p>
      :companies.map(company=><ReentryCard key={company.disputeOrderId} company={company} locale={locale} busy={busy} onApprove={approve}/>)}
  </section>;
}

function ReentryCard({company,locale,busy,onApprove}:{company:BlockedCompany;locale:string;busy:boolean;
  onApprove:(company:BlockedCompany,note:string)=>Promise<void>}) {
  const t=reentryCopy(locale);
  const [note,setNote]=useState("");
  const facts:[string,string][]=[[t.domain,company.domain],[t.order,company.disputeOrderId],
    [t.amount,formatEuro(company.amountMinor)],[t.lostAt,new Date(company.lostAt).toISOString()]];
  return <article className="flow-panel">
    <h2>{company.companyName}</h2>
    <dl className="account-facts">{facts.map(([label,value])=><div key={label}>
      <dt>{label}</dt><dd style={{overflowWrap:"anywhere"}}>{value}</dd></div>)}</dl>
    <form onSubmit={event=>event.preventDefault()}>
      <fieldset disabled={busy} style={{border:0,padding:0}}>
        <label>{t.note}<textarea value={note} onChange={event=>setNote(event.target.value)} required maxLength={2000} rows={3}
          aria-describedby={"reentry-note-"+company.disputeOrderId}/></label>
        <p className="flow-note" id={"reentry-note-"+company.disputeOrderId}>{t.noteHelp}</p>
        <div className="flow-actions">
          <button type="button" disabled={!note.trim()} onClick={()=>void onApprove(company,note)}>{busy?t.working:t.approve}</button>
        </div>
      </fieldset>
    </form>
  </article>;
}
