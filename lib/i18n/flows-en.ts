/**
 * Copy for the account and Business onboarding screens: the English source.
 *
 * English is the source of truth for every key. The other nineteen languages
 * live beside this file (`flows-cs.ts`, `flows-de.ts`, ...), are gathered by
 * `flows.ts` behind `flowsFor(locale)`, and are held to this key set - and to
 * the same placeholders and numbers - by `tests/flows-i18n.test.ts`. Adding a
 * key here without adding it everywhere fails type-checking and that test.
 *
 * Kept in its own module rather than in `en.ts` because these screens are a
 * separate surface with their own review path. The versioned legal wording that
 * these screens quote (participation terms statement, logo permission
 * statement) is NOT copied here: it lives in `lib/business` and is recorded
 * against a version, so it is translated only together with a reviewed new
 * version, never by a catalogue edit.
 */
import type { ApplicationState } from "../preseason/authorization.ts";
import type { BusinessJoinStep } from "../business/onboarding.ts";

export const flows={
  signIn:"Sign in", signUp:"Create account", signOut:"Sign out", account:"Account",
  register:"Register", email:"Email", password:"Password",
  signInTitle:"Sign in to Origin Trophy",
  signInIntro:"Use the email and password you registered with.",
  signUpTitle:"Create your Origin Trophy account",
  signUpIntro:"Your login email can be a personal address. You will confirm a separate company work email later, during the Business application.",
  passwordHint:"At least 12 characters. Length matters more than symbols.",
  submitting:"Working…", retry:"Try again",
  signInCta:"Sign in", signUpCta:"Create account",
  haveAccount:"Already have an account?", noAccount:"No account yet?",
  signUpAccepted:"Check your inbox. If that address is not registered yet, a confirmation is on its way.",
  signUpNeutral:"We answer the same way whether or not an address is already registered, so this page cannot be used to discover who has an account.",
  signedOut:"You are signed out.",
  invalidCredentials:"That email and password combination was not accepted.",
  // The credential rules are stated BEFORE the request, because the server
  // answers a refused email or password with one indistinguishable
  // `invalid_request` and nothing was written - so "something went wrong,
  // nothing was saved" described neither what happened nor what to do.
  secondFactor: "Verification code",
  secondFactorHint: "The six-digit code from your authenticator app.",
  secondFactorWanted: "Enter the verification code from your authenticator app.",

  emailRequired:"Enter the email address for your account.",
  passwordRequired:"Enter your password.",
  passwordTooShort:"Your password must be at least 12 characters.",
  credentialsRejected:"That email address or password was not accepted. Use a valid email address and a password of at least 12 characters.",
  genericFailure:"Something went wrong. Nothing was saved.",
  rateLimited:"Too many attempts. Wait a moment and try again.",
  offline:"Could not reach the server. Check your connection and try again.",

  verifyEmailTitle:"Confirm your email",
  verifyEmailIntro:"Open the confirmation link we sent you. You can also paste the code from that message here.",
  verifyEmailCta:"Confirm email",
  verifyEmailDone:"Your account email is confirmed.",
  verifyEmailFailed:"That confirmation link is invalid, expired or already used.",
  verifyEmailResend:"Send a new confirmation",
  verifyEmailPending:"Your account email is not confirmed yet.",
  verifyEmailVerified:"Account email confirmed",
  // The field that holds a single-use code needs a name of its own. It used to
  // borrow the submit button's label, which named the action rather than the
  // input - and on the Business work-email page named the wrong thing entirely.
  tokenLabel:"Confirmation code",

  // Password reset: asking for a link, then choosing the new password. The
  // request is answered the same way for every address, so the copy never says
  // whether one has an account.
  forgotPassword:"Forgot your password?",
  forgotTitle:"Reset your password",
  forgotIntro:"Enter the email you signed up with. If it belongs to an account, we send a link to choose a new password. The link works once and expires in an hour.",
  forgotCta:"Send reset link",
  resetRequested:"If that address belongs to an account, a reset link is on its way. Check your inbox and, if it is not there, your spam folder.",
  resetTitle:"Choose a new password",
  resetIntro:"Choose a new password for your account. When it changes, every signed-in session is signed out.",
  resetCodeLabel:"Reset code",
  newPassword:"New password",
  resetCta:"Save new password",
  resetDone:"Your password was changed and every session was signed out. Sign in with the new password.",
  resetInvalid:"This link no longer works: it was already used, it expired, or a newer link replaced it. Ask for a new one.",
  resetRequestAgain:"Ask for a new link",

  mailDeferred:"Email delivery is not switched on yet, so no message can be sent at this moment. This is scheduled work, not an error on your side.",
  signUpUnavailable:"Registration is temporarily unavailable. Please try again later.",
  verificationMailDeferred:"Your account was created, but the confirmation email could not be sent right now. Sign in and use “Send a new confirmation” in your account.",

  accountTitle:"Your account",
  accountEmail:"Account email",
  accountWorkEmail:"Business work email",
  accountNotVerified:"Not confirmed",
  accountVerified:"Confirmed",

  joinTitleNew:"Take part in Origin Trophy",
  joinIntroNew:"Two participant worlds, ranked separately and never mixed.",
  joinBusiness:"Business", joinBusinessDesc:"Companies, brands and organizations. This is the path that is open now.",
  joinBusinessCta:"Start a Business application",
  joinBusinessResume:"Resume your Business application",
  joinPeople:"People", joinPeopleDesc:"Individuals, creators, athletes and public figures. People is part of the launch: you can create an account now. Profile onboarding is the next step and is not open yet, so there is nothing to apply for here.",
  joinPeopleBadge:"Opening soon",
  joinSignInFirst:"Sign in to start a Business application.",
  joinVerifyFirst:"Confirm your account email before starting a Business application.",
  // "Resume" is only true of an application that is still being written. A
  // submitted one cannot be resumed, and a reopened one is waiting on the
  // applicant for a named reason, so each state gets its own call to action.
  joinBusinessChanges:"Finish the changes a reviewer asked for",
  joinBusinessView:"View your submitted Business application",
  joinChangesNote:"A reviewer asked for changes before this application can go further.",
  joinSubmittedNote:"This application has been submitted. Open it to see its current state.",

  applicationTitle:"Business application",
  applicationIntro:"Saved as you go. You can close this page and come back to it.",
  legalName:"Legal company name", legalNameHint:"Exactly as registered.",
  registrationNumber:"Company registration number",
  registrationNumberHint:"The identifier the company is registered under, exactly as it appears on the register.",
  displayName:"Public display name", displayNameHint:"How the company appears on the board.",
  domain:"Official company domain", domainHint:"Only the domain, for example example.com. If you paste a full address, we remove https://, www. and the path for you.",
  workEmail:"Work email on that domain", workEmailHint:"Must be a mailbox on the domain above. This is separate from your login email.",
  country:"Primary country", countryHint:"Two-letter country code, for example CZ.",
  sector:"Sector", website:"Website", websiteHint:"The full address, for example https://www.example.com. We add https:// if you leave it out.",
  summary:"Short public description", summaryHint:"Optional. Shown on the public profile once approved.",
  attestation:"I am authorised to represent this company and the details above are accurate.",
  attestationRecorded:"Representative attestation recorded",
  attestationNeedsDetails:"Fill in the required company details before confirming this.",
  attestationWithdrawn:"You changed details the attestation covered, so it was withdrawn. Confirm it again.",
  saveDraft:"Save draft", saved:"Draft saved", savedAt:"Last saved",
  resumed:"Resumed your saved application.",
  conflict:"This application was changed somewhere else. Reload to get the latest version before saving again.",
  reload:"Reload",
  missing:"Still needed:",
  fieldInvalid:"Check this field.",

  claimTitle:"Confirm the company work email",
  claimIntro:"Business standing comes from proving you can read a mailbox on the company domain. Your login email is not enough, and confirming it does not confirm the company.",
  claimSend:"Send confirmation to the work email",
  claimSent:"Confirmation queued for the work email.",
  claimPending:"Confirmation pending",
  claimVerified:"Work email confirmed",
  claimUnverified:"Not confirmed yet",
  claimManual:"Manual review requested",
  claimNeedsEmail:"Enter the company domain and a work email on it first.",
  claimVerifyTitle:"Confirm the company work email",
  claimVerifyCta:"Confirm work email",
  claimVerifyDone:"The company work email is confirmed.",
  claimVerifyFailed:"That confirmation link is invalid, expired or already used. Ask for a new one from the application.",

  manualTitle:"Cannot use the automatic path?",
  manualIntro:"Some companies cannot receive a confirmation on the claimed domain — a shared mailbox nobody reads, a domain that takes no external mail, staff on a different domain. Describe the situation and a reviewer will look at it. This is a request, not an approval, and it grants nothing on its own.",
  manualReason:"Why the automatic confirmation cannot work",
  manualCta:"Request manual review",
  manualDone:"Manual review requested. A reviewer will follow up.",
  manualTooShort:"Please describe the situation in at least 20 characters.",

  submitTitle:"Submit for review",
  // The participation terms, beside the control they are a condition of. The
  // wording of the terms themselves, and their version, live in
  // `lib/business/participation-terms.ts` and are never copied here: these are
  // only the labels around them.
  termsTitle:"Business participation terms",
  termsLead:"Submitting an application requires accepting the current Business participation terms. This acceptance is separate from the representative statement and any logo confirmation.",
  termsReadLink:"Read the Business participation terms (opens in a new tab)",
  termsVersionLabel:"Version",
  termsRequired:"Read and accept the Business participation terms before submitting.",
  submitNeedsTerms:"Accept the Business participation terms before submitting.",
  submitTermsStale:"The Business participation terms changed while this page was open. Reload the page, read the current version and accept it before submitting.",
  submitIntro:"Submitting sends this application to a reviewer. It creates the company record, makes you its owner, and records the confirmed work email as your proof for this company.",
  submitCta:"Submit application",
  submitDone:"Application submitted. A reviewer will look at it.",
  submitBlocked:"Finish the application and confirm the work email before submitting.",
  submitIncomplete:"Some required details are still missing.",
  submitNeedsAttestation:"Confirm the representative statement before submitting.",
  submitNeedsWorkEmail:"Confirm the company work email before submitting.",
  submitDomainTaken:"Another company has already been registered on this domain. Contact support if that company is yours.",
  submitNameTaken:"That public display name is already in use. Choose a different one.",
  changesTitle:"A reviewer asked for changes",
  changesLead:"A reviewer looked at this application and asked for changes before it can go further.",
  changesNotesLabel:"What the reviewer asked for",
  changesWhatNow:"Correct the details below and send the application back for review. Nothing is published while this is open.",
  changesLockedFields:"The company domain and the confirmed work email are fixed once the company record exists, so they are shown below but cannot be edited. Correct everything else and send it back.",
  fieldLocked:"Fixed after submission - cannot be edited.",
  claimLocked:"The company domain and work email cannot be changed after the application has been submitted.",
  resubmitCta:"Send back for review",
  resubmitDone:"Sent back for review.",

  submittedTitle:"Submitted for review",
  submittedLead:"This application has been submitted and is waiting to be reviewed.",
  submittedIntro:"This application has been submitted and can no longer be edited here. A reviewer decides what happens next. If they ask for changes, this page reopens with exactly what they asked for, and you can correct it and send it back.",
  submittedCompany:"Company record",
  alreadySubmitted:"This application has already been submitted, so it can no longer be changed here.",

  brandTitle:"Company logo",
  brandIntro:"Upload the logo the board should show. A reviewer checks it before it appears anywhere public, and nothing is shown publicly until they approve it.",
  brandNotYetTitle:"Company logo",
  brandNotYet:"The logo belongs to the company record, so this opens once the application has been submitted.",
  brandNone:"No logo submitted yet.",
  brandStatePending:"Waiting for review",
  brandStateApproved:"Approved",
  brandStateRejected:"Not accepted",
  brandStateSuperseded:"Replaced",
  brandPendingNote:"This logo is waiting for a reviewer. It is not shown publicly while it waits.",
  brandApprovedNote:"This logo is approved and may be shown on public Origin Trophy surfaces.",
  brandRejectedNote:"A reviewer did not accept this logo. Read what they said, then upload a replacement.",
  brandRejectedLabel:"What the reviewer said",
  brandLivePrefix:"Currently published:",
  brandReplacingNote:"Your published logo stays up while this replacement is reviewed.",
  brandChoose:"Choose an image file",
  brandLimits:"PNG, JPEG or WebP. Up to 256 KB, between 64 and 4096 pixels on each side.",
  brandSelected:"Selected:",
  brandPermissionLabel:"Your confirmation",
  brandPermissionRequired:"Confirm the statement before uploading.",
  brandSubmitCta:"Submit logo for review",
  brandReplaceCta:"Replace and send for review",
  brandSubmitted:"Logo submitted. A reviewer will look at it.",
  brandPreviewAlt:"The logo submitted for this company",
  brandNoFile:"Choose an image file first.",
  brandTooLarge:"That file is larger than 256 KB. Export a smaller version and try again.",
  brandUnsupported:"That file is not a PNG, JPEG or WebP image. SVG files are not accepted.",
  brandMalformed:"That file could not be read as an image.",
  brandTooSmall:"That image is smaller than 64 pixels on one side.",
  brandTooManyPixels:"That image is larger than 4096 pixels on one side.",
  brandStale:"This page is out of date. Reload it and read the statement again before uploading.",
  brandConflict:"This company's logo changed somewhere else. Reload before uploading again.",
  brandStorageDown:"Logo storage is not available at this moment. Nothing was saved; try again shortly.",

  paymentTitle:"Payment step",
  // `/join` has no company in hand - the person may not even be signed in - so
  // this is the static, honest version of the same two facts the panel reports
  // from real state: the step unlocks on approval, and payment itself is still
  // closed on our side.
  paymentJoinNote:"An approved Business pays on its own application page. Payments are in test mode until the final payment terms are published: no real money is taken yet.",
  // Before an application has been submitted there is no company record for a
  // payment step to belong to, so the screen says that rather than describing a
  // lock it has not actually evaluated.
  paymentNotYet:"The payment step belongs to the company record, so this opens once the application has been submitted and a reviewer has approved it.",
  // A submitted company whose payment-readiness read failed is NOT the case
  // above: it has a company record, and this screen simply does not know the
  // answer. Saying so is the only honest option - claiming the step is shut
  // would invent a decision, and claiming it is open would invent an approval.
  paymentStateUnavailable:"Unavailable",
  paymentUnavailable:"The payment step for this company could not be read just now. This page therefore cannot say whether it is open, what would still be needed, or what your role could do with it. Nothing has been changed, ordered or charged. Reload the page to try again; if it keeps failing, contact support.",
  paymentStateLocked:"Locked",
  paymentStateUnlocked:"Unlocked",
  paymentLockedIntro:"This is where the Business entry payment happens once a reviewer approves the application. It is not open yet.",
  paymentUnlockedIntro:"A reviewer approved this Business, so the payment step is open for this company.",
  paymentLockedWhy:"What is still needed",
  // One line per server-derived blocker. Each states the durable fact that is
  // missing, never a promise about when it will be there.
  paymentBlockerApplicationMissing:"This company has no application record. Contact support.",
  paymentBlockerNotAccepted:"A reviewer has not approved this application yet.",
  paymentBlockerCompanyNotVerified:"This company is not in a verified state.",
  paymentBlockerParticipantMissing:"This company has no participant record. Contact support.",
  paymentBlockerNotBusiness:"This company's participant record is not a Business participant.",
  paymentBlockerParticipantNotActive:"This company's participant record is not active and verified.",
  paymentBlockerUnknown:"The server has not unlocked the payment step for this company.",
  // The honest part. The company-side unlock and the platform-side gaps are
  // different things and are reported separately, so an approved company is not
  // told its own approval is missing when what is missing is ours.
  paymentGapsTitle:"What is still limited on our side",
  paymentGapLive:"Payments are in test mode: no real money is taken yet. Live payments open once the final payment terms are published and switched on.",
  paymentGapProvider:"The payment provider is not connected on this site yet, so a checkout cannot open.",
  paymentGapTermsDraft:"The payment terms are a draft for legal review. A company accepts them for a test payment; the final terms will be shown and accepted again before any live payment.",
  paymentNoAmount:"The entry price is shown here once the step is open for this company.",
  // A role is a necessary condition, never a sufficient one, and the copy has to
  // read that way in both states: a locked company is locked for an Owner too,
  // and an approved one still cannot pay while checkout and the terms are
  // missing on our side. So the Owner/Admin line is split by `unlocked` rather
  // than saying one thing that is only true in one of the two cases.
  paymentRoleReadOnly:"Your role on this company is Viewer, which is read-only: only an Owner or an Admin can pay for this company.",
  paymentRoleMayPayLocked:"Your role on this company is Owner or Admin, which is the role a payment requires. It does not unlock anything by itself: the step stays shut for this company until a reviewer approves it.",
  paymentRoleMayPayUnlocked:"Your role on this company is Owner or Admin, so you can pay for this company.",
  checkoutQuoteUnavailable:"The price could not be read just now, so the payment cannot open. Reload the page in a moment.",
  checkoutSettling:"A checkout for this company ended without a confirmed payment. If it was paid, the provider's confirmation is still on its way, and the entry appears here once it arrives; otherwise a new payment can start after",
  paymentNothingCreated:"Nothing is charged until you confirm the payment on the payment provider's page, and your place appears only after the provider confirms it.",
  checkoutTitle:"Your entry",
  checkoutTierFoundingTen:"Founding Ten",
  checkoutTierEarlyFounders:"Early Founders",
  checkoutTierStandard:"Standard",
  checkoutMinimum:"Minimum for your tier",
  checkoutFoundingOpen:"Founding Ten places not yet taken by a confirmed payment",
  checkoutAmountLabel:"Amount in euro",
  checkoutAmountHint:"At least the minimum. The whole amount counts as support: a higher confirmed total gives a higher sponsored position. It is not an award or a quality rating.",
  checkoutTermsTitle:"Payment terms (draft for legal review)",
  checkoutMethods:"Card, Apple Pay or Google Pay, on Stripe's secure page. Test mode: no real money is taken.",
  checkoutPay:"Continue to secure payment",
  checkoutResume:"A payment for this company is already open, and holds its price until",
  checkoutResumeCta:"Continue that payment",
  checkoutWorking:"Opening the secure payment page…",
  checkoutProcessing:"Thank you. The payment provider has not confirmed the payment yet - coming back to this page is not a confirmation. This is a test payment: once confirmed it is recorded for testing, and test payments never appear on the public board.",
  checkoutCancelled:"The checkout was closed without paying, so nothing was charged. This company's place stays held until the time below; continue the payment to use it.",
  checkoutEntered:"This company's entry payment is confirmed.",
  checkoutClosed:"The campaign is closed, so no entry can be paid now.",
  checkoutPricingMissing:"No price is configured yet, so no entry can be paid now.",
  checkoutErrorAmount:"Enter an amount in euro, for example 25 or 25.50.",
  checkoutErrorBelowMinimum:"The amount is below the minimum for your tier.",
  checkoutErrorTooLarge:"The amount is above what one payment can carry.",
  checkoutErrorTerms:"Accept the payment terms to continue.",
  checkoutErrorStale:"The payment terms changed. Reload the page, read them again and accept the current version.",
  checkoutErrorQuoteChanged:"The last place at the previous price was taken while you were deciding, so the minimum changed. Check the new minimum and continue.",
  checkoutErrorProvider:"The payment provider did not answer. Nothing was charged; try again in a moment.",
  checkoutErrorUnavailable:"Payments cannot open on this site right now. Nothing was charged.",
  checkoutErrorForbidden:"Only an Owner or an Admin of this approved company can pay for it.",
  checkoutErrorEntered:"This company's entry payment is already confirmed.",
  checkoutErrorGeneric:"Something went wrong. Nothing was charged.",
  checkoutErrorRateLimited:"Too many attempts in a short time. Nothing was charged; wait a few minutes and try again.",
  checkoutErrorTooMany:"This company has started three checkout attempts today that did not end in a confirmed payment. Nothing was charged; a new one can start tomorrow. Successful payments do not count toward this limit.",
  checkoutReentry:"A payment for this company was taken back by a bank dispute that was decided against it, so a new checkout needs our approval first. An operator approves this by hand; nothing was charged and nothing is held for this company.",
  checkoutErrorReentry:"A new checkout cannot start until we approve this company's return after the bank dispute. Nothing was charged.",
  checkoutErrorSettling:"A checkout for this company may still be confirming. Nothing new was started; reload the page in a while.",
  topupTitle:"Add support",
  topupIntro:"Your company already holds its entry. A top-up adds more promotional support: a higher confirmed total gives a higher sponsored position. That is commercial visibility - not a quality rating, an award or an official Games or Trophy result, and none of those can be bought.",
  topupCurrent:"Current confirmed support",
  topupCurrentRank:"Current position on the test board",
  topupMinimum:"Minimum top-up",
  topupAmountLabel:"Custom amount in euro",
  topupAmountHint:"At least the minimum. Only confirmed payments count, and a refund or lost dispute takes back only that payment's support.",
  topupPresetsLabel:"Choose an amount",
  topupSuggested:"Suggested",
  topupDisputeOpen:"A dispute is open on one of this company's payments, so no top-up can start until it is decided. Nothing was charged.",
  topupPreviewTitle:"Provisional effect of this top-up",
  topupProvisional:"Provisional: worked out now from the confirmed support of other companies. Your position is set only once the payment is confirmed, and other companies' support may change before then.",
  topupProposed:"Proposed top-up",
  topupAfter:"Support if confirmed",
  topupRankNow:"Position now",
  topupRankAfter:"Position if confirmed",
  topupNotListed:"Not listed on the board: this company is not currently eligible for a position, so no position is shown.",
  topupNoPosition:"none yet",
  topupPreviewWorking:"Working out the provisional effect…",
  topupPreviewUnavailable:"The provisional effect could not be worked out just now. You can still pay; nothing here changes the amount.",
  topupNoEntry:"Top-ups are available once this company's entry payment is confirmed. There is no entry to add support to yet.",
  topupDisabled:"Top-ups are switched off for this campaign.",
  topupClosed:"The campaign is closed, so no top-up can be paid now.",
  topupPricingMissing:"No price configuration is available, so no top-up can be paid now.",
  topupUnavailable:"The top-up terms could not be read just now. Reload the page in a moment.",
  topupSettling:"A top-up checkout for this company ended without a confirmed payment. If it was paid, the provider's confirmation is still on its way and the support appears here once it arrives; otherwise a new top-up can start after",
  topupResume:"A top-up for this company is already open, and keeps its terms until",
  topupResumeCta:"Continue that top-up",
  topupPay:"Continue to secure top-up payment",
  topupProcessing:"Thank you. The payment provider has not confirmed the top-up yet - coming back to this page is not a confirmation, and no position changes until it is confirmed. This is a test payment: it is recorded for testing and never appears on the public board.",
  topupCancelled:"The top-up checkout was closed without paying, so nothing was charged. It stays open until the time below; continue it to use it.",
  topupViewerOnly:"Your role on this company is Viewer, which is read-only: only an Owner or an Admin can add support.",
  topupErrorBelowMinimum:"The amount is below the minimum top-up.",
  topupErrorNoEntry:"This company has no confirmed entry to add support to.",
  topupErrorDisabled:"Top-ups are switched off for this campaign. Nothing was charged.",
  topupErrorQuoteChanged:"The top-up terms changed while you were deciding. Check them and continue.",
  topupErrorPendingDiffers:"A top-up for a different amount is already open for this company, so nothing new was started and nothing was charged. The amount below is that open top-up's; continue it, or wait until it expires to start another amount.",
  topupErrorTooMany:"This company has started three checkout attempts today (entry and top-ups together) that did not end in a confirmed payment. Nothing was charged; a new one can start tomorrow. Successful payments do not count toward this limit.",
  topupErrorDisputeOpen:"A dispute is open on one of this company's payments, so no top-up can start until it is decided. Nothing was charged.",
  topupDailyCap:"This company has reached its daily limit of top-ups: in any 24 hours, top-ups that are paid, or still open or settling, count toward it. The limit protects against card testing. Nothing was charged. A new top-up can start once an earlier one is more than 24 hours old, or contact support to ask for a temporary exception.",
  topupErrorDailyCap:"This company has reached its daily limit of top-ups (paid, open or settling top-ups in the last 24 hours), which protects against card testing. Nothing was charged. A new top-up can start once an earlier one is more than 24 hours old, or contact support to ask for a temporary exception.",
  topupLeftOne:"1 top-up left today",
  topupLeftMany:"{n} top-ups left today",
  topupLeftNone:"No top-ups left today",
  unauthorized:"You need to be signed in to do that.",
  emailUnverifiedGate:"Confirm your account email first.",

  // Added with the localisation of these screens: strings that used to be
  // hard-coded English in the components, the application state names, and the
  // guidance around the company domain, website and work-email confirmation.
  stateDraft:"Not submitted", stateSubmitted:"Awaiting review", stateUnderReview:"Under review",
  stateChangesRequested:"Changes requested", stateAccepted:"Accepted", stateRejected:"Not accepted",
  fieldInvalidDomain:"Enter just the company domain, for example example.com.",
  fieldInvalidWebsite:"Enter a full web address, for example https://www.example.com.",
  claimAlreadyVerified:"The work email on this domain is already confirmed. You do not need to confirm it again.",
  claimVerifiedField:"Confirmed. If you change it, the work email has to be confirmed again.",
  claimEditedReverify:"You changed the company domain or the work email after it was confirmed. Save the draft, then confirm the work email again before submitting.",
  claimEditedSaveFirst:"Save the draft first. The confirmation is sent to the saved work email.",
  submitNeedsReverify:"The company domain or work email changed after it was confirmed. Confirm the work email again before submitting.",
} as const;

/** The shape every language must fill: the same keys, free-text values. */
export type FlowMessages={readonly [K in keyof typeof flows]:string};

/**
 * What each application state is called on screen, keyed by the state the
 * `applications` row actually holds.
 *
 * Submitting does NOT start a review. `submitted` and `under_review` are
 * separate states and only a reviewer moves between them, so they must never
 * share a label: showing "Under review" the moment somebody presses submit
 * announces a review that has not begun. Everything here reports a state, never
 * a promise about one.
 */
export function applicationStateLabelsFor(m:FlowMessages):Record<ApplicationState,string> {
  return {
    // `draft` is unreachable from this flow - an application is created already
    // submitted - but the map is total so that a state added later cannot quietly
    // fall through to whatever label happens to be nearby.
    draft:m.stateDraft,
    submitted:m.stateSubmitted,
    under_review:m.stateUnderReview,
    changes_requested:m.stateChangesRequested,
    accepted:m.stateAccepted,
    rejected:m.stateRejected,
  };
}
export const applicationStateLabels:Record<ApplicationState,string>=applicationStateLabelsFor(flows);

/**
 * Where `/join`'s Business call to action goes, and what it says, for each step
 * the applicant can actually be on.
 *
 * Separated from the page for the same reason `applicationStateLabels` is: the
 * mapping from a state the server derived to the words shown for it is the part
 * that can quietly go wrong, and it should be assertable on its own. It used to
 * live inline and knew only two cases - draft or no draft - so an application
 * that had been submitted, and one a reviewer had sent back, were both offered
 * as "Resume your Business application".
 */
export type BusinessJoinAction={href:`/${string}`;label:string;note:string|null};
export function businessJoinActionsFor(m:FlowMessages):Record<BusinessJoinStep,BusinessJoinAction> {
  return {
    sign_in:{href:"/sign-in",label:m.signIn,note:m.joinSignInFirst},
    verify_email:{href:"/account",label:m.verifyEmailCta,note:m.joinVerifyFirst},
    start:{href:"/join/business",label:m.joinBusinessCta,note:null},
    resume:{href:"/join/business",label:m.joinBusinessResume,note:null},
    // Submitted, but reopened: the applicant is the one holding this up, and the
    // reviewer's own words are on the application page.
    changes_requested:{href:"/join/business",label:m.joinBusinessChanges,
      note:m.joinChangesNote},
    // Submitted and closed, in any of its closed states - awaiting review, under
    // review, accepted or not accepted. There is still somewhere to go, because
    // the read-back, the logo and the payment step all live there, but nothing to
    // resume; and the note names no outcome, because this step does not know which
    // of those four states the application is in. The page itself does, and shows
    // it.
    submitted:{href:"/join/business",label:m.joinBusinessView,
      note:m.joinSubmittedNote},
  };
}
export const businessJoinActions:Record<BusinessJoinStep,BusinessJoinAction>=businessJoinActionsFor(flows);
