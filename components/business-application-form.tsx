"use client";

import { useState } from "react";
import { apiGet, apiPost } from "@/lib/client/api";
import { isCzechIco, normalizeIco, type AresResult } from "@/lib/business/ares";
import { aresCopy } from "@/lib/i18n/ares-copy";
import { flows, applicationStateLabelsFor, type FlowMessages } from "@/lib/i18n/flows-en";
import {
  confirmedClaimEdited, COUNTRY_PLACEHOLDER, DOMAIN_PLACEHOLDER, normalizeDomainInput,
  normalizeWebsiteInput, normalizeWorkEmailInput, WEBSITE_PLACEHOLDER, WORK_EMAIL_PLACEHOLDER,
} from "@/lib/business/input-normalization";
import {
  ATTESTED_BUSINESS_DRAFT_FIELDS, canSubmitDraft, LOCKED_AFTER_SUBMISSION,
  type BusinessDraftView,
} from "@/lib/business/onboarding";
import {
  BUSINESS_PARTICIPATION_TERMS,
  BUSINESS_PARTICIPATION_TERMS_PATH, BUSINESS_PARTICIPATION_TERMS_STATEMENT,
  BUSINESS_PARTICIPATION_TERMS_VERSION,
} from "@/lib/business/participation-terms";

type Save={kind:"idle"}|{kind:"working"}|{kind:"saved";at:number}
  |{kind:"field";field:string}|{kind:"conflict"}|{kind:"error";message:string};
type Claim={kind:"idle"}|{kind:"working"}|{kind:"sent"}|{kind:"deferred"}
  |{kind:"error";message:string};
type Submit={kind:"idle"}|{kind:"working"}|{kind:"error";message:string};

/**
 * The fields, in on-screen order, with their copy in the visitor's language.
 *
 * Placeholders are formats, not words, so they are the same in every language
 * and come from `input-normalization.ts` beside the functions that clean up
 * what is typed into them. `type="text"` is used for the domain and website
 * rather than `url`: the browser's own URL check would refuse the bare
 * `example.com` that these fields are meant to accept and tidy up.
 */
const fieldsFor=(t:FlowMessages)=>[
  {name:"legalName",label:t.legalName,hint:t.legalNameHint,placeholder:"",type:"text",autoComplete:"organization"},
  {name:"registrationNumber",label:t.registrationNumber,hint:t.registrationNumberHint,placeholder:"",type:"text",autoComplete:"off"},
  {name:"displayName",label:t.displayName,hint:t.displayNameHint,placeholder:"",type:"text",autoComplete:"organization"},
  {name:"domain",label:t.domain,hint:t.domainHint,placeholder:DOMAIN_PLACEHOLDER,type:"text",autoComplete:"url",inputMode:"url" as const},
  {name:"workEmail",label:t.workEmail,hint:t.workEmailHint,placeholder:WORK_EMAIL_PLACEHOLDER,type:"email",autoComplete:"email",inputMode:"email" as const},
  {name:"country",label:t.country,hint:t.countryHint,placeholder:COUNTRY_PLACEHOLDER,type:"text",autoComplete:"country"},
  {name:"sector",label:t.sector,hint:"",placeholder:"",type:"text",autoComplete:"off"},
  {name:"website",label:t.website,hint:t.websiteHint,placeholder:WEBSITE_PLACEHOLDER,type:"text",autoComplete:"url",inputMode:"url" as const},
  {name:"summary",label:t.summary,hint:t.summaryHint,placeholder:"",type:"textarea",autoComplete:"off"},
] as const;

type FieldName=ReturnType<typeof fieldsFor>[number]["name"];

/** When a save happened, read in an event handler only - never while rendering. */
const clock=()=>Date.now();

/** One list per language, built once: the copy is constant for a given language. */
const fieldLists=new WeakMap<FlowMessages,ReturnType<typeof fieldsFor>>();
function fieldsOf(t:FlowMessages) {
  let list=fieldLists.get(t);
  if(!list) { list=fieldsFor(t); fieldLists.set(t,list); }
  return list;
}

/** Fields whose typed value is tidied when the person leaves them. */
const TIDIED:Partial<Record<FieldName,(value:string)=>string>>={
  domain:normalizeDomainInput, website:normalizeWebsiteInput, workEmail:normalizeWorkEmailInput,
};

/** The claim identity, straight from the server's own list - never a second copy. */
const LOCKED=new Set<string>(LOCKED_AFTER_SUBMISSION);

/**
 * Whether a recorded attestation no longer covers what the form now says.
 *
 * The list of covered details comes from the server's own export rather than
 * from a second copy kept in step by a comment, which is the drift that matters
 * most here: a covered field this file forgot would leave the box ticked on
 * screen while the server had already withdrawn the attestation underneath it.
 *
 * Exported because it is the product rule - which details the statement is
 * about - rather than a rendering detail, and because the notice, the checkbox
 * and the server's own withdrawal all have to agree about it.
 */
export function attestationOutOfDate(
  draft:BusinessDraftView|null,values:Record<string,string>):boolean {
  if(draft?.attestedAt==null)return false;
  // Compared the way the server compares them: after the same tidying. Retyping
  // the domain as `https://WWW.Example.com/` is not a change of what was
  // attested, and must not untick the box that the server would leave ticked.
  return ATTESTED_BUSINESS_DRAFT_FIELDS.some(field=>{
    const tidy=TIDIED[field as FieldName]??((value:string)=>value.trim());
    return tidy(values[field]??"")!==(draft[field]??"");
  });
}

const valuesOf=(draft:BusinessDraftView|null):Record<FieldName,string>=>({
  legalName:draft?.legalName??"", registrationNumber:draft?.registrationNumber??"",
  displayName:draft?.displayName??"",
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
export function BusinessApplicationForm({initialDraft,messages=flows}:
  {initialDraft:BusinessDraftView|null;messages?:FlowMessages}) {
  const t=messages;
  const FIELDS=fieldsOf(t);
  const applicationStateLabels=applicationStateLabelsFor(t);
  const [draft,setDraft]=useState<BusinessDraftView|null>(initialDraft);
  const [values,setValues]=useState(valuesOf(initialDraft));
  const [attested,setAttested]=useState(initialDraft?.attestedAt!=null);
  // A statement that went away on its own has to say so. The box used to untick
  // itself silently - the wording for this existed and was never rendered - so
  // the only way to find out was to try to submit and be refused.
  const [withdrawn,setWithdrawn]=useState(false);
  const [save,setSave]=useState<Save>({kind:"idle"});
  const [claim,setClaim]=useState<Claim>({kind:"idle"});
  const [reason,setReason]=useState("");
  const [manual,setManual]=useState<Save>({kind:"idle"});
  const [submit,setSubmit]=useState<Submit>({kind:"idle"});
  /**
   * The participation terms, accepted per submission rather than remembered.
   *
   * It starts false and is NEVER seeded from the draft - not on a first
   * submission and not on a resubmission. An acceptance is evidence about ONE
   * submission: a box that arrived already ticked because of something the
   * person did in an earlier round would claim an acceptance they have not given
   * for this one, and the server records what this request carries. It is reset
   * to false after every accepted submission for the same reason.
   */
  const [termsAccepted,setTermsAccepted]=useState(false);
  // The ARES autofill under the IČO field (lib/business/ares.ts).
  const [ares,setAres]=useState<{kind:"idle"|"working"}|AresResult>({kind:"idle"});
  async function fillFromAres(typed:string) {
    const ico=normalizeIco(typed);
    if(!isCzechIco(ico)){setAres({kind:"idle"});return;}
    setAres({kind:"working"});
    const result=await apiGet<AresResult>(`/api/business/ares?ico=${ico}`);
    if(!result.ok||!("status" in result.data)){setAres({status:"unavailable"});return;}
    const found=result.data;
    setAres(found);
    if(found.status!=="found"||found.company.dissolved)return;
    // Only empty fields are filled, so nothing the person typed is overwritten.
    setValues(current=>({...current,
      legalName:current.legalName.trim()?current.legalName:found.company.legalName,
      displayName:current.displayName.trim()?current.displayName:found.company.legalName,
      country:current.country.trim()?current.country:"CZ"}));
  }
  const aresText=(()=>{
    const copy=aresCopy(typeof document==="undefined"?"en":document.documentElement.lang);
    if("kind" in ares)return ares.kind==="working"?copy.working:null;
    if(ares.status==="found")return ares.company.dissolved?copy.dissolved
      :copy.found.replace("{name}",ares.company.legalName).replace("{address}",ares.company.address??"");
    return ares.status==="not_found"?copy.notFound:copy.unavailable;
  })();

  const working=save.kind==="working";
  const submitting=submit.kind==="working";
  const workEmailState=draft?.workEmailState??"unverified";
  const submitted=draft?.submitted===true;
  // Whether the form may be written to is a question about the APPLICATION, not
  // about whether this draft was once submitted: a reviewer who asks for changes
  // opens it again. The server decides and says so; this only renders it.
  const editable=draft===null||draft.editable;
  const changeRequest=draft?.changeRequest??null;

  // One predicate for the submit button and its own click handler, for the
  // reason `canSubmitDraft` exists at all: those two had drifted before, and a
  // control whose guard disagrees with its `disabled` is a control that silently
  // does nothing. The terms belong in it because a submission without them is a
  // refusal the person can see coming.
  //
  // Also shut while a CONFIRMED claim detail has been edited and not yet
  // confirmed again: the work-email proof covers one exact domain and mailbox,
  // and what is typed no longer matches it. The server resets the proof when
  // such an edit is saved and re-checks everything at submission; this only
  // stops the button promising what the server would refuse.
  const claimEdited=confirmedClaimEdited(workEmailState,draft,values);
  const maySubmit=canSubmitDraft(draft)&&termsAccepted&&!claimEdited;
  // The saved claim differs from the typed one, whatever its state. The
  // confirmation mail goes to the SAVED address, so sending it before saving
  // would confirm something other than what the form shows.
  const claimUnsaved=draft!==null&&(
    normalizeDomainInput(values.domain)!==(draft.domain??"")
    ||normalizeWorkEmailInput(values.workEmail)!==(draft.workEmail??""));

  function set(name:FieldName,value:string) {
    // Functional, so a second field's event queued in the same batch cannot be
    // built on - and overwrite - a snapshot taken before the first one landed.
    setValues(current=>({...current,[name]:value}));
    if(save.kind==="field"&&save.field===name)setSave({kind:"idle"});
    // Untick as soon as a covered detail is edited, and say so, so the person
    // sees the attestation go rather than reading about it after saving. The
    // server withdraws it either way and is the authority; this only stops the
    // checkbox from claiming consent to details it was never given for.
    //
    // Judged from this event's own rendered snapshot rather than from the
    // functional update above: the question is only whether THIS edit moved a
    // covered detail away from what the draft records, and a covered field can
    // never move back into agreement by being edited elsewhere.
    if(attestationOutOfDate(draft,{...values,[name]:value})) {
      setAttested(false);setWithdrawn(true);
    }
  }

  /** Tidy a field when the person leaves it, so they see what will be saved. */
  function tidy(name:FieldName) {
    const fix=TIDIED[name];
    if(fix&&values[name]!==fix(values[name]))set(name,fix(values[name]));
  }

  async function reload() {
    const result=await apiGet<{draft:BusinessDraftView|null}>("/api/business/application");
    if(result.ok&&result.data.draft) {
      setDraft(result.data.draft);
      setValues(valuesOf(result.data.draft));
      setAttested(result.data.draft.attestedAt!==null);
      setWithdrawn(false);
      setSave({kind:"idle"});
    }
  }

  async function submitDraft(event:React.FormEvent) {
    event.preventDefault();
    await persist();
  }

  /**
   * Saves the form as it stands. Also run on its own when a field is left and
   * when the representative statement is ticked, so "saved as you go" holds and
   * nobody has to find the save button before they can submit. `attestedNow`
   * carries a tick from the same event, before state has caught up.
   */
  async function persist(attestedNow:boolean=attested) {
    if(working)return;
    setSave({kind:"working"});
    // Every field is sent, including the empty ones. The server treats an empty
    // value as "not filled in yet" rather than as a validation failure, which is
    // what makes a half-finished form saveable at all; completeness is only
    // required at submission and is reported back as missingFields.
    const fields:Record<string,string|boolean>={};
    for(const field of FIELDS)fields[field.name]=TIDIED[field.name]?.(values[field.name])??values[field.name];
    // The attestation is sent as it currently stands, so unticking it withdraws
    // it. The server withdraws it by itself when the details it covered change.
    fields.attested=attestedNow;
    const result=await apiPost<{draft:BusinessDraftView}>("/api/business/application",
      {fields,expectedRevision:draft?.revision??null});
    if(result.ok) {
      setDraft(result.data.draft);
      // Resync from the server: it may have withdrawn the attestation because
      // this very save changed something the statement covered. If it did so
      // while the box was still ticked, that is exactly the case the notice is
      // for - the server, not the person, took the statement back.
      const recorded=result.data.draft.attestedAt!=null;
      setAttested(recorded);
      setWithdrawn(attestedNow&&!recorded);
      setSave({kind:"saved",at:clock()});
      return;
    }
    if(result.status===0) { setSave({kind:"error",message:t.offline}); return; }
    // Submitted is not a conflict a reload fixes - it is final - so it reloads
    // into the submitted view instead of offering to retry the save.
    if(result.error==="already_submitted") { await reload(); return; }
    // Not a conflict a reload fixes either: the domain and the proved work email
    // are what the company record was created against.
    if(result.error==="claim_locked") { setSave({kind:"error",message:t.claimLocked}); return; }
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
    if(result.ok) { setDraft(result.data.draft); setManual({kind:"saved",at:clock()}); return; }
    if(result.status===0) { setManual({kind:"error",message:t.offline}); return; }
    if(result.error==="rate_limited") { setManual({kind:"error",message:t.rateLimited}); return; }
    setManual({kind:"error",message:t.genericFailure});
  }

  /**
   * Submission. It is deliberately a separate, explicit act from saving: saving
   * keeps a private form, submitting creates the company record, makes this
   * account its owner and hands the application to a reviewer.
   *
   * The server decides. `readyToSubmit` only governs whether the button is
   * enabled, and a retry after a lost response is answered with the submission
   * that already happened rather than a second company.
   */
  async function submitApplication() {
    // Guarded on what the server says may happen, not on whether this draft was
    // ever submitted. A reopened application is submitted AND resubmittable, so
    // the old check made the resubmit button post nothing at all. `maySubmit` is
    // the one predicate this guard and the button's `disabled` share, for
    // exactly that reason, and it includes the terms.
    if(submitting||working||!maySubmit)return;
    setSubmit({kind:"working"});
    const result=await apiPost<{status:string;companyId:string;draft:BusinessDraftView}>(
      "/api/business/application/submit",
      // The exact literals the server requires. The version travels with the
      // acceptance, so a page opened before the terms changed is refused rather
      // than silently recorded against wording nobody read.
      {expectedRevision:draft?.revision??null,termsAccepted:true,
        termsVersion:BUSINESS_PARTICIPATION_TERMS_VERSION});
    if(result.ok) {
      setDraft(result.data.draft);
      // A new round needs a new acceptance, so the box goes back to unticked.
      setTermsAccepted(false);
      setSubmit({kind:"idle"});
      return;
    }
    if(result.status===0) { setSubmit({kind:"error",message:t.offline}); return; }
    if(result.error==="already_submitted") {
      await reload(); setTermsAccepted(false); setSubmit({kind:"idle"}); return;
    }
    // Before the generic 409: "the terms changed" has its own remedy - read the
    // current ones - and "reload before saving again" would not say it.
    if(result.error==="terms_version_stale") {
      setTermsAccepted(false);
      setSubmit({kind:"error",message:t.submitTermsStale}); return;
    }
    if(result.status===409) { setSubmit({kind:"error",message:t.conflict}); return; }
    if(result.error==="rate_limited") { setSubmit({kind:"error",message:t.rateLimited}); return; }
    if(result.status===401||result.status===403) { setSubmit({kind:"error",message:t.unauthorized}); return; }
    const reasons:Record<string,string>={
      incomplete:t.submitIncomplete, attestation_required:t.submitNeedsAttestation,
      work_email_unverified:t.submitNeedsWorkEmail, domain_already_claimed:t.submitDomainTaken,
      display_name_unavailable:t.submitNameTaken, no_draft:t.submitBlocked,
      terms_acceptance_required:t.submitNeedsTerms, terms_version_stale:t.submitTermsStale,
    };
    const reason=(result.data as {reason?:unknown})?.reason;
    setSubmit({kind:"error",
      message:typeof reason==="string"&&reason in reasons?reasons[reason]:t.genericFailure});
  }

  /**
   * A submitted application is the record of a real business under review, so
   * the form is gone rather than disabled: there is nothing here the person can
   * still change, and an editable-looking form whose every save is refused would
   * be a dead control.
   */
  if(submitted&&!editable) {
    // The pill reports the state the application record actually holds. It is
    // NOT derived from "this draft was submitted": submitted and under_review
    // are different states that only a reviewer moves between, and labelling a
    // fresh submission "Under review" would announce a review nobody has begun.
    const state=draft?.applicationState??null;
    const stateLabel=state!==null?applicationStateLabels[state]:t.submittedTitle;
    return <section className="flow-panel">
    <h2>{t.submittedTitle} <span className={`state-pill ${state==="accepted"?"state-ok":"state-warn"}`}>
      {stateLabel}</span></h2>
    <p className="flow-note">{t.submittedIntro}</p>
    <dl className="flow-summary">
      <div><dt>{t.displayName}</dt><dd>{draft?.displayName}</dd></div>
      <div><dt>{t.legalName}</dt><dd>{draft?.legalName}</dd></div>
      <div><dt>{t.registrationNumber}</dt><dd>{draft?.registrationNumber}</dd></div>
      <div><dt>{t.domain}</dt><dd>{draft?.domain}</dd></div>
      <div><dt>{t.workEmail}</dt><dd>{draft?.workEmail}</dd></div>
      <div><dt>{t.country}</dt><dd>{draft?.country}</dd></div>
      <div><dt>{t.sector}</dt><dd>{draft?.sector}</dd></div>
    </dl>
  </section>;
  }

  const labelOf=(name:string)=>FIELDS.find(field=>field.name===name)?.label??name;
  // Saved values, to tell whether leaving a field changed anything worth saving.
  const savedValues=valuesOf(draft);
  function autosave(name:FieldName) {
    if(!editable||working||save.kind==="conflict")return;
    // A confirmed work-email claim is only ever changed by an explicit save:
    // saving it resets the proof, which must not happen by tabbing past a field.
    if(workEmailState==="verified"&&(name==="domain"||name==="workEmail"))return;
    const tidied=TIDIED[name]?.(values[name])??values[name];
    if(tidied!==savedValues[name])void persist();
  }
  const missingSteps:{target:string;label:string}[]=[
    ...(draft===null?[{target:`app-${FIELDS[0].name}`,label:t.submitIncomplete}]
      :draft.missingFields.map(name=>({target:`app-${name}`,label:labelOf(name)}))),
    ...(draft?.attestedAt==null?[{target:"app-attested",label:t.submitNeedsAttestation}]:[]),
    ...(workEmailState!=="verified"?[{target:"app-claim",label:t.submitNeedsWorkEmail}]:[]),
    ...(!termsAccepted?[{target:"app-terms",label:t.termsRequired}]:[]),
  ];
  function goTo(id:string) {
    const element=document.getElementById(id);
    element?.scrollIntoView({behavior:"smooth",block:"center"});
    element?.focus({preventScroll:true});
  }
  const invalidText=(name:string)=>name==="domain"?t.fieldInvalidDomain
    :name==="website"?t.fieldInvalidWebsite:t.fieldInvalid;

  const claimPill=
    workEmailState==="verified"?{cls:"state-ok",label:t.claimVerified}:
    workEmailState==="pending"?{cls:"state-warn",label:t.claimPending}:
    workEmailState==="manual_review"?{cls:"state-warn",label:t.claimManual}:
    {cls:"state-warn",label:t.claimUnverified};

  return <>
    {/* The reviewer's own words, above the fields they are about. A
        `changes_requested` state with no readable reason would be a dead end. */}
    {changeRequest&&<section className="flow-panel flow-changes">
      <h2>{t.changesTitle} <span className="state-pill state-warn">
        {applicationStateLabels.changes_requested}</span></h2>
      <p className="flow-note">{t.changesLead}</p>
      <h3 className="flow-subhead">{t.changesNotesLabel}</h3>
      <blockquote className="flow-quote">{changeRequest.notes}</blockquote>
      <p className="flow-note">{t.changesWhatNow}</p>
      <p className="flow-note">{t.changesLockedFields}</p>
    </section>}

    <form className="flow-form" onSubmit={submitDraft} noValidate>
      {FIELDS.map(field=>{
        const invalid=save.kind==="field"&&save.field===field.name;
        // Once a company exists, the claim identity is fixed. The field is shown
        // - it is part of what was submitted and the person should see it - but
        // it is disabled rather than editable and then refused on save.
        const locked=submitted&&LOCKED.has(field.name);
        const disabled=working||locked;
        return <label key={field.name} className={invalid?"flow-field flow-field-invalid":"flow-field"}>
          <span>{field.label}</span>
          {field.type==="textarea"
            ?<textarea id={`app-${field.name}`} name={field.name} rows={3} value={values[field.name]} disabled={disabled}
              onBlur={()=>autosave(field.name)}
              aria-invalid={invalid||undefined}
              onChange={event=>set(field.name,event.target.value)}/>
            :<input id={`app-${field.name}`} name={field.name} type={field.type} value={values[field.name]} disabled={disabled}
              placeholder={field.placeholder||undefined}
              autoComplete={field.autoComplete} autoCapitalize="none" spellCheck={false}
              inputMode={"inputMode" in field?field.inputMode:undefined}
              aria-invalid={invalid||undefined}
              onChange={event=>set(field.name,event.target.value)}
              onBlur={()=>{tidy(field.name);if(field.name==="registrationNumber"&&!locked)void fillFromAres(values.registrationNumber);
                autosave(field.name);}}/>}
          {field.name==="registrationNumber"&&aresText&&<small role="status">{aresText}</small>}
          {locked?<small>{t.fieldLocked}</small>:field.hint&&<small>{field.hint}</small>}
          {/* A confirmed detail says so beside itself, and says what editing it
              costs, instead of leaving the person to discover that at submit. */}
          {!locked&&workEmailState==="verified"&&(field.name==="domain"||field.name==="workEmail")
            &&<small>{t.claimVerifiedField}</small>}
          {invalid&&<small className="flow-error" role="alert">{invalidText(field.name)}</small>}
        </label>;
      })}

      {/* Stays editable on purpose. The statement covers the details as they
          are, so changing them withdraws it server-side and the person has to
          give it again; a permanently disabled box would hide that. */}
      <label className="flow-check">
        <input id="app-attested" type="checkbox" checked={attested} disabled={working}
          onChange={event=>{const checked=event.target.checked;setAttested(checked);if(checked)setWithdrawn(false);
            if(editable)void persist(checked);}}/>
        <span>{t.attestation}</span>
      </label>
      {withdrawn&&<p className="flow-message flow-warn" role="status">{t.attestationWithdrawn}</p>}
      {!withdrawn&&draft?.attestedAt!=null&&<p className="flow-note">{t.attestationRecorded}</p>}
      {draft?.attestedAt==null&&attested&&(draft?.missingFields.length??0)>0&&
        <p className="flow-note">{t.attestationNeedsDetails}</p>}

      {save.kind==="saved"&&<p className="flow-message flow-success" role="status">{t.saved}</p>}
      {save.kind==="conflict"&&<p className="flow-message flow-warn" role="alert">
        {t.conflict} <button type="button" className="flow-inline" onClick={reload}>{t.reload}</button>
      </p>}
      {save.kind==="error"&&<p className="flow-message flow-error" role="alert">{save.message}</p>}
      {save.kind==="field"&&<p className="flow-message flow-error" role="alert">{invalidText(save.field)}</p>}

      {draft&&draft.missingFields.length>0&&
        <p className="flow-note">{t.missing} {draft.missingFields.map(name=>labelOf(name)).join(", ")}</p>}

      <button type="submit" className="flow-primary" disabled={working}>
        {working?t.submitting:t.saveDraft}
      </button>
    </form>

    <section className="flow-panel" id="app-claim" tabIndex={-1}>
      <h2>{t.claimTitle} <span className={`state-pill ${claimPill.cls}`}>{claimPill.label}</span></h2>
      <p className="flow-note">{t.claimIntro}</p>
      {claim.kind==="sent"&&<p className="flow-message flow-success" role="status">{t.claimSent}</p>}
      {claim.kind==="deferred"&&<p className="flow-message flow-warn" role="status">{t.mailDeferred}</p>}
      {claim.kind==="error"&&<p className="flow-message flow-error" role="alert">{claim.message}</p>}
      {/* Already confirmed and not edited: nothing to ask for, so the control is
          not offered at all and the person is told they are done with this. */}
      {workEmailState==="verified"&&!claimEdited&&<p className="flow-note">{t.claimAlreadyVerified}</p>}
      {claimEdited&&<p className="flow-message flow-warn" role="status">{t.claimEditedReverify}</p>}
      {(workEmailState!=="verified"||claimEdited)&&<button type="button" className="flow-secondary" onClick={requestClaim}
        disabled={claim.kind==="working"||!draft?.workEmail||claimUnsaved}>
        {claim.kind==="working"?t.submitting:t.claimSend}
      </button>}
      {!draft?.workEmail&&<p className="flow-note">{t.claimNeedsEmail}</p>}
      {draft?.workEmail&&claimUnsaved&&<p className="flow-note">{t.claimEditedSaveFirst}</p>}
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
        {/* Same rule the rest of this form follows: a control that is shut says
            why, beside itself. This one was disabled on the work email with the
            reason only printed in the panel above it. */}
        {!draft?.workEmail&&<p className="flow-note">{t.claimNeedsEmail}</p>}
      </form>
    </section>}

    <section className="flow-panel">
      <h2>{t.submitTitle}</h2>
      <p className="flow-note">{t.submitIntro}</p>
      <ul className="policy-points">
        {BUSINESS_PARTICIPATION_TERMS.summary.map((point,index)=><li key={index} lang="en">{point}</li>)}
      </ul>

      {/* The participation terms, immediately before the control they are a
          condition of. The link names the exact published document, and the
          version beside it is the one this form posts and the server records -
          all three read from the same module the policy page renders, so what is
          read, what is ticked and what is stored cannot drift apart.

          This is a separate act from the representative attestation above.
          That one is a statement about the person and the company's details and
          is recorded on the draft; this one is acceptance of the conditions and
          is recorded per submission. Neither stands in for the other, and
          neither stands in for the work-email proof or the logo confirmation. */}
      <h3 className="flow-subhead">{t.termsTitle}</h3>
      <p className="flow-note">{t.termsLead}</p>
      <p className="flow-note">
        {/* A plain external-document anchor opens a second tab so the person can
            read the full policy without losing unsaved application fields. */}
        <a href={BUSINESS_PARTICIPATION_TERMS_PATH} target="_blank" rel="noopener noreferrer">
          {t.termsReadLink}</a>
        {" · "}{t.termsVersionLabel} {BUSINESS_PARTICIPATION_TERMS_VERSION}
      </p>
      <label className="flow-check">
        <input id="app-terms" type="checkbox" name="termsAccepted" checked={termsAccepted}
          disabled={submitting||working}
          onChange={event=>setTermsAccepted(event.target.checked)}/>
        <span lang="en">{BUSINESS_PARTICIPATION_TERMS_STATEMENT}</span>
      </label>

      {submit.kind==="error"&&<p className="flow-message flow-error" role="alert">{submit.message}</p>}
      {/* Disabled until the server itself says the application is ready AND the
          terms have been accepted for this submission, and the reason is always
          on screen beside it, so this is never a control that looks available
          and does nothing. */}
      <button type="button" className="flow-primary" onClick={submitApplication}
        disabled={submitting||working||!maySubmit}>
        {submitting?t.submitting:(submitted?t.resubmitCta:t.submitCta)}
      </button>
      {claimEdited&&<p className="flow-note">{t.submitNeedsReverify}</p>}
      {/* What still stands between the person and submitting, each item one
          click away from the place it is fixed, instead of one generic line. */}
      {!claimEdited&&!submitting&&missingSteps.length>0&&<ul className="flow-missing">
        {missingSteps.map(step=><li key={step.target}>
          <button type="button" className="flow-missing-step" onClick={()=>goTo(step.target)}>{step.label}</button>
        </li>)}
      </ul>}
    </section>
  </>;
}
