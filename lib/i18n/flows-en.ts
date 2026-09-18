/**
 * Copy for the account and Business onboarding screens.
 *
 * English only, deliberately and temporarily. The twenty-language catalogue in
 * this folder is enforced key-for-key by a test, so adding these ~50 strings
 * would mean inventing ~950 translations - including the representative
 * attestation and the disclosure copy - with no native reviewer. Fabricated
 * legal wording in nineteen languages is a worse outcome than an English-only
 * flow, so the public marketing surface keeps its full localisation and this
 * flow is tracked as deferred localisation work.
 *
 * Keeping it in its own module rather than in `en.ts` is what stops it from
 * silently becoming a hole in that enforced contract.
 */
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

  mailDeferred:"Email delivery is not switched on yet, so no message can be sent at this moment. This is scheduled work, not an error on your side.",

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
  joinPeople:"People", joinPeopleDesc:"Individuals, creators, athletes and public figures. Coming later — People onboarding is not open and nothing here can be started yet.",
  joinPeopleBadge:"Coming later",
  joinSignInFirst:"Sign in to start a Business application.",
  joinVerifyFirst:"Confirm your account email before starting a Business application.",

  applicationTitle:"Business application",
  applicationIntro:"Saved as you go. You can close this page and come back to it.",
  legalName:"Legal company name", legalNameHint:"Exactly as registered.",
  displayName:"Public display name", displayNameHint:"How the company appears on the board.",
  domain:"Official company domain", domainHint:"For example acme.com, without https://",
  workEmail:"Work email on that domain", workEmailHint:"Must be a mailbox on the domain above. This is separate from your login email.",
  country:"Primary country", countryHint:"Two-letter country code, for example CZ.",
  sector:"Sector", website:"Website", websiteHint:"Full address including https://",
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

  paymentLater:"Payment step",
  paymentLaterDesc:"Opens once the application is approved. Not available yet.",
  unauthorized:"You need to be signed in to do that.",
  emailUnverifiedGate:"Confirm your account email first.",
} as const;

export type FlowMessages=typeof flows;
