import type { CredentialCopy, AuthErrorCopy } from "../i18n/auth-copy.ts";
import { flows as t } from "../i18n/flows-en.ts";

/**
 * What the sign-in and sign-up form can decide for itself, and what it says
 * about a refusal the server sent back.
 *
 * Kept out of the component - and free of JSX - because it is policy rather
 * than rendering, and because it is the part a test can hold against the real
 * endpoint's real answers.
 */
export type AuthMode="sign-in"|"sign-up";

/**
 * The password length the server enforces, restated here so the form can say so
 * before spending a request, and one of five hourly sign-up attempts, on an
 * answer that cannot name the problem.
 *
 * It is a restatement, not a second authority: the server re-decides every
 * credential, and a test pins this number to `passwordSchema` so the two cannot
 * drift apart silently.
 */
export const PASSWORD_MIN_LENGTH=12;

export type CredentialProblem={field:"email"|"password";message:string};

/**
 * What the form can tell the person about their own input before asking the
 * server.
 *
 * Deliberately only the rules the screen already states out loud: an address is
 * required, a password is required, and on registration it must reach the
 * documented minimum length. The address FORMAT is not re-judged here - that
 * rule lives in `emailSchema` on the server and copying it would create a second
 * one that drifts - so a malformed address is still refused there and reported
 * by `authErrorMessage`.
 *
 * It reveals nothing: these are the published rules, and the answer is identical
 * whether or not the address is registered, so the neutral sign-up response is
 * untouched.
 */
export function credentialProblem(mode:AuthMode,email:string,password:string,copy:CredentialCopy=t):CredentialProblem|null {
  if(email.trim()==="")return {field:"email",message:copy.emailRequired};
  if(password==="")return {field:"password",message:copy.passwordRequired};
  // Registration only. No stored password can be shorter than the current
  // floor, but refusing to even attempt a sign-in with one would turn a policy
  // note into a lockout if that floor ever moved.
  if(mode==="sign-up"&&password.length<PASSWORD_MIN_LENGTH)
    return {field:"password",message:copy.passwordTooShort};
  return null;
}

/**
 * The refusal the form is currently showing: the field it is flagging, if it
 * knows one, and the sentence on screen.
 *
 * They are one thing, not two. The flag is what `aria-invalid` and
 * `aria-describedby` are built from, and the sentence is what
 * `aria-describedby` points AT, so withdrawing one without the other leaves a
 * message with nothing referring to it - which is what happened: editing the
 * flagged field dropped the flag and left the stale `role="alert"` sentence
 * standing.
 */
export type CredentialFeedback={problem:CredentialProblem|null;message:string|null};

/**
 * What the form is showing after the person edits one of the two fields.
 *
 * A client-side refusal belongs to a named field, so editing that field
 * withdraws the whole thing - flag and sentence together - because the person
 * is answering it.
 *
 * A refusal the SERVER sent names no field: `invalid_request` deliberately does
 * not say whether the address or the password was the problem. Clearing it on
 * an edit would be this form deciding which field caused it, so it stays until
 * the next request answers it.
 */
export function feedbackAfterEditing(
  current:CredentialFeedback,field:"email"|"password"):CredentialFeedback {
  if(current.problem===null)return current;
  if(current.problem.field!==field)return current;
  return {problem:null,message:null};
}

/**
 * The message for a refusal the server actually sent.
 *
 * `invalid_request` is what `handleSignUp` answers when `emailSchema` or
 * `passwordSchema` refuses the credential - its only refusal, because a more
 * specific one would start telling the caller which half was wrong. It used to
 * fall through to "Something went wrong. Nothing was saved.", which described
 * neither what happened nor what to change; it now names both candidates
 * without distinguishing between them.
 */
export function authErrorMessage(code:string,status:number,copy:AuthErrorCopy=t):string {
  if(status===0)return copy.offline;
  if(code==="rate_limited")return copy.rateLimited;
  if(code==="invalid_credentials")return copy.invalidCredentials;
  if(code==="invalid_request")return copy.credentialsRejected;
  // The human check failed or expired: a fresh one is drawn, then try again.
  if(code==="human_check_failed")return copy.humanCheckFailed??copy.genericFailure;
  // At sign-up the two 503s mean different things: no scheduler (nothing was
  // created, try again later) and a refused first mail (the account exists).
  if(code==="delivery_unavailable")return copy.signUpUnavailable;
  if(code==="verification_mail_deferred")return copy.verificationMailDeferred;
  // Supplied auth-page copy can explain a service outage; legacy callers keep
  // the exact generic default. This changes text only, never the API answer.
  if(code==="auth_unavailable")return copy.serviceUnavailable??copy.genericFailure;
  return copy.genericFailure;
}
