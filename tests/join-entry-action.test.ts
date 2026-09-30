import { test } from "node:test";
import assert from "node:assert/strict";
import {
  businessJoinStep, viewOf, type BusinessDraft, type BusinessJoinStep,
} from "../lib/business/onboarding.ts";
import { businessJoinActions, flows } from "../lib/i18n/flows-en.ts";

/**
 * What `/join` offers the Business applicant next.
 *
 * The defect these exist for: the page decided this from one fact - whether a
 * draft row existed - so an application that had been submitted and closed was
 * offered as "Resume your Business application", and so was one a reviewer had
 * sent back, with nothing on the page saying a reviewer was waiting.
 *
 * The draft view is built with the server's own `viewOf` rather than by hand,
 * so "submitted" and "editable" mean here exactly what they mean in the service
 * - a test that re-declared them would pass while the page still lied.
 */
const draftOf=(overrides:Partial<BusinessDraft>={}):BusinessDraft=>({
  id:"draft-1", accountId:"account-1",
  legalName:"Acme s.r.o.", registrationNumber:"12345678", displayName:"Acme",
  domain:"acme.test", workEmail:"owner@acme.test", country:"CZ", sector:"Software",
  website:"https://acme.test", summary:"",
  attestedAt:1_700_000_000_000, attestationVersion:"v1", attestationLocale:"en",
  workEmailState:"verified", workEmailVerifiedAt:1_700_000_000_000, manualReviewReason:null,
  claimGenerationId:"generation-1", claimTokenId:null,
  submittedAt:null, companyId:null,
  revision:1, createdAt:1, updatedAt:1,
  ...overrides,
});

const unsubmitted=viewOf(draftOf());
const submitted=viewOf(draftOf({submittedAt:1_700_000_100_000,companyId:"company-1"}),
  {state:"submitted",revision:1,changeRequest:null});
const reopened=viewOf(draftOf({submittedAt:1_700_000_100_000,companyId:"company-1"}),
  {state:"changes_requested",revision:2,changeRequest:
    {id:"change-1",notes:"Use the registered legal name.",requestedAt:2,requestedRevision:1}});
const accepted=viewOf(draftOf({submittedAt:1_700_000_100_000,companyId:"company-1"}),
  {state:"accepted",revision:3,changeRequest:null});

test("the gates come before the application, in the order the journey needs them",()=>{
  // Signed out beats everything, including a draft that could not exist yet.
  assert.equal(businessJoinStep({signedIn:false,emailVerified:false,draft:null}),"sign_in");
  assert.equal(businessJoinStep({signedIn:false,emailVerified:true,draft:unsubmitted}),"sign_in");
  // A confirmed account email is the next gate, whatever the draft says.
  assert.equal(businessJoinStep({signedIn:true,emailVerified:false,draft:null}),"verify_email");
  assert.equal(businessJoinStep({signedIn:true,emailVerified:false,draft:submitted}),"verify_email");
});

test("a submitted application is never offered as something to resume",()=>{
  assert.equal(businessJoinStep({signedIn:true,emailVerified:true,draft:null}),"start");
  assert.equal(businessJoinStep({signedIn:true,emailVerified:true,draft:unsubmitted}),"resume");
  // The two that used to collapse into "resume".
  assert.equal(businessJoinStep({signedIn:true,emailVerified:true,draft:submitted}),"submitted");
  assert.equal(businessJoinStep({signedIn:true,emailVerified:true,draft:accepted}),"submitted");
  // Submitted AND writable is a change request and nothing else.
  assert.equal(businessJoinStep({signedIn:true,emailVerified:true,draft:reopened}),"changes_requested");
  assert.equal(reopened.editable,true,"viewOf must reopen a changes_requested application");
  assert.equal(submitted.editable,false,"viewOf must keep a submitted application closed");
});

test("every step has a destination and a distinct call to action",()=>{
  const steps:BusinessJoinStep[]=
    ["sign_in","verify_email","start","resume","changes_requested","submitted"];
  const labels=new Set<string>();
  for(const step of steps) {
    const action=businessJoinActions[step];
    assert.ok(action,step);
    assert.ok(action.href.startsWith("/"),`${step} must point somewhere real`);
    assert.ok(action.label.trim().length>0,`${step} needs a label`);
    labels.add(action.label);
  }
  assert.equal(labels.size,steps.length,"two steps must not share one call to action");
});

test("the copy for a closed or reopened application does not promise a resumable form",()=>{
  assert.equal(businessJoinActions.submitted.label,flows.joinBusinessView);
  assert.notEqual(businessJoinActions.submitted.label,flows.joinBusinessResume);
  assert.equal(businessJoinActions.submitted.note,flows.joinSubmittedNote);
  // A reviewer is waiting on the applicant, and the page has to say so rather
  // than leaving the only clue on the application page itself.
  assert.equal(businessJoinActions.changes_requested.label,flows.joinBusinessChanges);
  assert.match(businessJoinActions.changes_requested.note??"",/reviewer asked for changes/);
  // And both still lead to the application page, which is where the read-back,
  // the logo and the payment step live.
  assert.equal(businessJoinActions.submitted.href,"/join/business");
  assert.equal(businessJoinActions.changes_requested.href,"/join/business");
});
