"use client";

import { useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { flows as t } from "@/lib/i18n/flows-en";
import type { BusinessDraftView } from "@/lib/business/onboarding";

type Save={kind:"idle"}|{kind:"working"}|{kind:"saved";at:number}
  |{kind:"field";field:string}|{kind:"conflict"}|{kind:"error";message:string};
type Claim={kind:"idle"}|{kind:"working"}|{kind:"sent"}|{kind:"deferred"}
  |{kind:"error";message:string};

const FIELDS=[
  {name:"legalName",label:t.legalName,hint:t.legalNameHint,type:"text",autoComplete:"organization"},
  {name:"displayName",label:t.displayName,hint:t.displayNameHint,type:"text",autoComplete:"organization"},
  {name:"domain",label:t.domain,hint:t.domainHint,type:"text",autoComplete:"url",inputMode:"url" as const},
  {name:"workEmail",label:t.workEmail,hint:t.workEmailHint,type:"email",autoComplete:"email",inputMode:"email" as const},
  {name:"country",label:t.country,hint:t.countryHint,type:"text",autoComplete:"country"},
  {name:"sector",label:t.sector,hint:"",type:"text",autoComplete:"off"},
  {name:"website",label:t.website,hint:t.websiteHint,type:"url",autoComplete:"url",inputMode:"url" as const},
  {name:"summary",label:t.summary,hint:t.summaryHint,type:"textarea",autoComplete:"off"},
] as const;

type FieldName=(typeof FIELDS)[number]["name"];

/** Kept in step with ATTESTED_BUSINESS_DRAFT_FIELDS on the server. */
const ATTESTED_FIELDS=new Set<FieldName>(["legalName","displayName","domain","workEmail","country","sector"]);

const valuesOf=(draft:BusinessDraftView|null):Record<FieldName,string>=>({
  legalName:draft?.legalName??"", displayName:draft?.displayName??"",
  domain:draft?.domain??"", workEmail:draft?.workEmail??"",
  country:draft?.country??"", sector:draft?.sector??"",
  website:draft?.website??"", summary:draft?.summary??"",
});

/**
 * The resumable application form.
 *
 * It is deliberately an explicit "save draft" rather than a silent autosave.
 * Every save is a revision-checked write: the server refuses a save built on a
 * stale revision, and the honest recovery for that is to tell the person their
 * application changed elsewhere and offer a reload, which only makes sense if
 * they know when a save happened.
 *
 * The claim panel never decides anything about standing. It reports the state
 * the server returned and offers the two paths the server actually supports:
 * ask for confirmation mail, or ask for manual review.
 */
export function BusinessApplicationForm({initialDraft}:{initialDraft:BusinessDraftView|null}) {
  const [draft,setDraft]=useState<BusinessDraftView|null>(initialDraft);
  const [values,setValues]=useState(valuesOf(initialDraft));
  const [attested,setAttested]=useState(initialDraft?.attestedAt!=null);
  const [save,setSave]=useState<Save>({kind:"idle"});
  const [claim,setClaim]=useState<Claim>({kind:"idle"});
  const [reason,setReason]=useState("");
  const [manual,setManual]=useState<Save>({kind:"idle"});

  const working=save.kind==="working";
  const workEmailState=draft?.workEmailState??"unverified";

  function set(name:FieldName,value:string) {
    setValues(current=>({...current,[name]:value}));
    if(save.kind==="field"&&save.field===name)setSave({kind:"idle"});
    // Untick as soon as a covered detail is edited, so the person sees the
    // attestation go rather than discovering it after saving. The server
    // withdraws it either way and is the authority; this only stops the
    // checkbox from claiming consent to details it was never given for.
    if(draft?.attestedAt!=null&&ATTESTED_FIELDS.has(name)&&value!==(draft[name]??""))
      setAttested(false);
  }

  async function reload() {
    const result=await apiGet<{draft:BusinessDraftView|null}>("/api/business/application");
    if(result.ok&&result.data.draft) {
      setDraft(result.data.draft);
      setValues(valuesOf(result.data.draft));
      setAttested(result.data.draft.attestedAt!==null);
      setSave({kind:"idle"});
    }
  }

  async function submitDraft(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    setSave({kind:"working"});
    // Every field is sent, including the empty ones. The server treats an empty
    // value as "not filled in yet" rather than as a validation failure, which is
    // what makes a half-finished form saveable at all; completeness is only
    // required at submission and is reported back as missingFields.
    const fields:Record<string,string|boolean>={};
    for(const field of FIELDS)fields[field.name]=values[field.name];
    // The attestation is sent as it currently stands, so unticking it withdraws
    // it. The server withdraws it by itself when the details it covered change.
    fields.attested=attested;
    const result=await apiPost<{draft:BusinessDraftView}>("/api/business/application",
      {fields,expectedRevision:draft?.revision??null});
    if(result.ok) {
      setDraft(result.data.draft);
      // Resync from the server: it may have withdrawn the attestation because
      // this very save changed something the statement covered.
      setAttested(result.data.draft.attestedAt!=null);
      setSave({kind:"saved",at:Date.now()});
      return;
    }
    if(result.status===0) { setSave({kind:"error",message:t.offline}); return; }
    if(result.status===409) { setSave({kind:"conflict"}); return; }
    if(result.error==="invalid_field"&&result.field) { setSave({kind:"field",field:result.field}); return; }
    if(result.error==="rate_limited") { setSave({kind:"error",message:t.rateLimited}); return; }
    if(result.error==="email_unverified") { setSave({kind:"error",message:t.emailUnverifiedGate}); return; }
    if(result.status===401||result.status===403) { setSave({kind:"error",message:t.unauthorized}); return; }
    setSave({kind:"error",message:t.genericFailure});
  }

  async function requestClaim() {
    if(claim.kind==="working")return;
    setClaim({kind:"working"});
    const result=await apiPost<{status:string}>("/api/business/application/work-email",{});
    if(result.ok) { setClaim({kind:"sent"}); await reload(); return; }
    if(result.status===0) { setClaim({kind:"error",message:t.offline}); return; }
    if(result.status===503) { setClaim({kind:"deferred"}); return; }
    if(result.error==="rate_limited") { setClaim({kind:"error",message:t.rateLimited}); return; }
    setClaim({kind:"error",message:t.claimNeedsEmail});
  }

  async function requestManual(event:React.FormEvent) {
    event.preventDefault();
    if(manual.kind==="working")return;
    if(reason.trim().length<20) { setManual({kind:"error",message:t.manualTooShort}); return; }
    setManual({kind:"working"});
    const result=await apiPost<{draft:BusinessDraftView}>("/api/business/application/manual-review",{reason});
    if(result.ok) { setDraft(result.data.draft); setManual({kind:"saved",at:Date.now()}); return; }
    if(result.status===0) { setManual({kind:"error",message:t.offline}); return; }
    if(result.error==="rate_limited") { setManual({kind:"error",message:t.rateLimited}); return; }
    setManual({kind:"error",message:t.genericFailure});
  }

  const claimPill=
    workEmailState==="verified"?{cls:"state-ok",label:t.claimVerified}:
    workEmailState==="pending"?{cls:"state-warn",label:t.claimPending}:
    workEmailState==="manual_review"?{cls:"state-warn",label:t.claimManual}:
    {cls:"state-warn",label:t.claimUnverified};

  return <>
    <form className="flow-form" onSubmit={submitDraft} noValidate>
      {FIELDS.map(field=>{
        const invalid=save.kind==="field"&&save.field===field.name;
        return <label key={field.name} className={invalid?"flow-field flow-field-invalid":"flow-field"}>
          <span>{field.label}</span>
          {field.type==="textarea"
            ?<textarea name={field.name} rows={3} value={values[field.name]} disabled={working}
              onChange={event=>set(field.name,event.target.value)}/>
            :<input name={field.name} type={field.type} value={values[field.name]} disabled={working}
              autoComplete={field.autoComplete} autoCapitalize="none" spellCheck={false}
              inputMode={"inputMode" in field?field.inputMode:undefined}
              onChange={event=>set(field.name,event.target.value)}/>}
          {field.hint&&<small>{field.hint}</small>}
          {invalid&&<small className="flow-error" role="alert">{t.fieldInvalid}</small>}
        </label>;
      })}

      {/* Stays editable on purpose. The statement covers the details as they
          are, so changing them withdraws it server-side and the person has to
          give it again; a permanently disabled box would hide that. */}
      <label className="flow-check">
        <input type="checkbox" checked={attested} disabled={working}
          onChange={event=>setAttested(event.target.checked)}/>
        <span>{t.attestation}</span>
      </label>
      {draft?.attestedAt!=null&&<p className="flow-note">{t.attestationRecorded}</p>}
      {draft?.attestedAt==null&&attested&&(draft?.missingFields.length??0)>0&&
        <p className="flow-note">{t.attestationNeedsDetails}</p>}

      {save.kind==="saved"&&<p className="flow-message flow-success" role="status">{t.saved}</p>}
      {save.kind==="conflict"&&<p className="flow-message flow-warn" role="alert">
        {t.conflict} <button type="button" className="flow-inline" onClick={reload}>{t.reload}</button>
      </p>}
      {save.kind==="error"&&<p className="flow-message flow-error" role="alert">{save.message}</p>}
      {save.kind==="field"&&<p className="flow-message flow-error" role="alert">{t.fieldInvalid}</p>}

      {draft&&draft.missingFields.length>0&&
        <p className="flow-note">{t.missing} {draft.missingFields.join(", ")}</p>}

      <button type="submit" className="flow-primary" disabled={working}>
        {working?t.submitting:t.saveDraft}
      </button>
    </form>

    <section className="flow-panel">
      <h2>{t.claimTitle} <span className={`state-pill ${claimPill.cls}`}>{claimPill.label}</span></h2>
      <p className="flow-note">{t.claimIntro}</p>
      {claim.kind==="sent"&&<p className="flow-message flow-success" role="status">{t.claimSent}</p>}
      {claim.kind==="deferred"&&<p className="flow-message flow-warn" role="status">{t.mailDeferred}</p>}
      {claim.kind==="error"&&<p className="flow-message flow-error" role="alert">{claim.message}</p>}
      <button type="button" className="flow-secondary" onClick={requestClaim}
        disabled={claim.kind==="working"||workEmailState==="verified"||!draft?.workEmail}>
        {claim.kind==="working"?t.submitting:t.claimSend}
      </button>
      {!draft?.workEmail&&<p className="flow-note">{t.claimNeedsEmail}</p>}
    </section>

    {workEmailState!=="verified"&&<section className="flow-panel">
      <h2>{t.manualTitle}</h2>
      <p className="flow-note">{t.manualIntro}</p>
      <form className="flow-form" onSubmit={requestManual} noValidate>
        <label className="flow-field">
          <span>{t.manualReason}</span>
          <textarea rows={3} value={reason} disabled={manual.kind==="working"}
            onChange={event=>setReason(event.target.value)}/>
        </label>
        {manual.kind==="saved"&&<p className="flow-message flow-success" role="status">{t.manualDone}</p>}
        {manual.kind==="error"&&<p className="flow-message flow-error" role="alert">{manual.message}</p>}
        <button type="submit" className="flow-secondary" disabled={manual.kind==="working"||!draft?.workEmail}>
          {manual.kind==="working"?t.submitting:t.manualCta}
        </button>
      </form>
    </section>}
  </>;
}
