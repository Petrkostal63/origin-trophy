import type { ApiResult } from "./api";

/**
 * What the two password-reset calls can mean to the person, read from the
 * reviewed endpoints' answers and nothing else.
 *
 * Asking for a link is answered the same way for every address (202), so
 * "sent" never claims an account exists. 503 means no mail can be sent at all
 * right now, which is said plainly rather than pretending a link is coming.
 * Completing a reset is refused with one indistinguishable `reset_failed`
 * whether the link was used, expired or superseded, so that is one outcome too.
 */
export type ResetRequestOutcome="sent"|"unavailable"|"rate_limited"|"offline"|"failed";
export type ResetCompleteOutcome="reset"|"invalid_link"|"rate_limited"|"offline"|"failed";

export function resetRequestOutcome(result:ApiResult<unknown>):ResetRequestOutcome {
  if(result.ok)return "sent";
  if(result.status===0)return "offline";
  if(result.error==="rate_limited")return "rate_limited";
  if(result.status===503)return "unavailable";
  return "failed";
}

export function resetCompleteOutcome(result:ApiResult<unknown>):ResetCompleteOutcome {
  if(result.ok)return "reset";
  if(result.status===0)return "offline";
  if(result.error==="rate_limited")return "rate_limited";
  if(result.error==="reset_failed")return "invalid_link";
  return "failed";
}
