"use client";
import { useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { reviewCopy } from "@/lib/i18n/review";
import type { ReviewedApplication } from "@/lib/business/review";

type Action="start"|"changes"|"approve"|"reject";
type Reply={status:"reviewing"|"changes_requested"|"decided";application?:ReviewedApplication};
type Check="legalEntity"|"domain"|"authority";

export function BusinessReviewWorkspace({initial,locale}:{initial:ReviewedApplication[]|null;locale:string}) {
  const t=reviewCopy(locale);
  const [applications,setApplications]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null);
  async function reload() {
    setBusy(true);setNotice(null);
    const result=await apiGet<{applications:ReviewedApplication[]}>("/api/business/review/queue");
    if(result.ok&&Array.isArray(result.data?.applications))setApplications(result.data.applications);
    else {setApplications(null);setNotice({error:true,text:!result.ok&&(result.status===401||result.status===403)?t.forbidden:t.unavailable});}
    setBusy(false);
  }
  async function act(application:ReviewedApplication,action:Action,notes:string,checks:Record<Check,boolean>) {
    setBusy(true);setNotice(null);
    const result=await apiPost<Reply>("/api/business/review/"+action,{
      companyId:application.companyId,expectedRevision:application.revision,notes,checks
    });
    if(result.ok&&(result.data?.status==="decided"||result.data?.application)) {
      setApplications(current=>current?.flatMap(item=>item.companyId!==application.companyId?[item]
        :result.data.status==="decided"?[]:[result.data.application!])??null);
      setNotice({error:false,text:t.success});
    } else {
      const reason=!result.ok&&result.data&&typeof result.data==="object"
        ?(result.data as {reason?:string}).reason:undefined;
      const code=!result.ok?result.error:"";
      setNotice({error:true,text:code==="revision_conflict"?t.conflict
        :!result.ok&&(result.status===401||result.status===403)?t.forbidden
        :reason==="checks_required"?t.checks_required:reason==="notes_required"?t.notes_required
        :reason==="not_reviewable"?t.not_reviewable:t.generic});
      // A stale revision or lost identity must never retain actionable controls.
      if(!result.ok&&(result.status===409||result.status===401||result.status===403))setApplications(null);
    }
    setBusy(false);
  }
  return <section aria-busy={busy} lang={locale==="cs"?"cs":"en"} dir="ltr">
    {locale!=="cs"&&locale!=="en"&&<p lang="en" className="flow-note">{t.fallback}</p>}
    <p>{t.scope}</p>
    <button type="button" className="flow-primary" disabled={busy} onClick={()=>void reload()}>{busy?t.loading:t.reload}</button>
    {notice&&<p className={"flow-message "+(notice.error?"flow-error":"flow-success")} role={notice.error?"alert":"status"}>{notice.text}</p>}
    {applications===null?<p role="status">{t.unavailable}</p>:applications.length===0?<p role="status">{t.empty}</p>
      :applications.map(application=><ReviewCard key={application.companyId+":"+application.revision}
        application={application} locale={locale} busy={busy} onAction={act}/>)}
  </section>;
}

function ReviewCard({application,locale,busy,onAction}:{application:ReviewedApplication;locale:string;busy:boolean;
  onAction:(application:ReviewedApplication,action:Action,notes:string,checks:Record<Check,boolean>)=>Promise<void>}) {
  const t=reviewCopy(locale);
  const [notes,setNotes]=useState("");
  const [checks,setChecks]=useState<Record<Check,boolean>>({legalEntity:false,domain:false,authority:false});
  const {evidence}=application;
  const controls=application.state==="submitted"||application.state==="under_review";
  const fields=[
    [t.legal,evidence.legalName],[t.registration,evidence.registrationNumber],[t.domain,application.domain],
    [t.country,evidence.country],[t.sector,evidence.sector],[t.summary,evidence.summary],[t.website,evidence.website],
    [t.attestation,evidence.attestedAt===null?null:new Date(evidence.attestedAt).toISOString()],
    [t.terms,evidence.termsVersion]
  ];
  return <article className="flow-panel">
    <h2>{application.companyName}</h2>
    <p>{t[application.state]} · {t.revision} {application.revision}</p>
    <dl className="account-facts">{fields.map(([label,value])=><div key={label}>
      <dt>{label}</dt><dd style={{overflowWrap:"anywhere"}}>{value||t.missing}</dd>
    </div>)}</dl>
    {application.outstandingChangeRequest&&<p>{application.outstandingChangeRequest.notes}</p>}
    {evidence.autoReview&&<div className="auto-review-findings">
      <h3>{t.autoReview}</h3>
      <ul>{evidence.autoReview.map(finding=><li key={finding.name} data-passed={String(finding.passed)}>
        <span aria-hidden="true">{finding.passed===true?"✓":finding.passed===false?"✗":"?"}</span> {finding.detail}</li>)}</ul>
    </div>}
    {!controls?<p>{t.waiting}</p>:<form onSubmit={event=>event.preventDefault()}>
      <fieldset disabled={busy} style={{border:0,padding:0}}>
        <label>{t.notes}<textarea value={notes} onChange={event=>setNotes(event.target.value)}
          required maxLength={2000} rows={4} aria-describedby={"review-notes-"+application.companyId}/></label>
        <p className="flow-note" id={"review-notes-"+application.companyId}>{t.notesHelp}</p>
        {application.state==="under_review"&&<div>{(["legalEntity","domain","authority"] as Check[]).map(check=>
          <label key={check} style={{display:"block",margin:"12px 0"}}><input type="checkbox" checked={checks[check]}
            onChange={event=>setChecks(current=>({...current,[check]:event.target.checked}))}/>
            {" "}{check==="legalEntity"?t.legalCheck:check==="domain"?t.domainCheck:t.authorityCheck}</label>)}</div>}
        <div className="flow-actions">
          {application.state==="submitted"?<button type="button" disabled={!notes.trim()}
            onClick={()=>void onAction(application,"start",notes,checks)}>{t.start}</button>:<>
            <button type="button" disabled={!notes.trim()||!Object.values(checks).every(Boolean)}
              onClick={()=>void onAction(application,"approve",notes,checks)}>{t.approve}</button>
            <button type="button" disabled={!notes.trim()}
              onClick={()=>void onAction(application,"reject",notes,checks)}>{t.reject}</button>
            <button type="button" disabled={notes.trim().length<20}
              onClick={()=>void onAction(application,"changes",notes,checks)}>{t.changes}</button>
          </>}
        </div>
      </fieldset>
    </form>}
  </article>;
}
