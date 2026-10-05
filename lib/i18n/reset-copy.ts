import type { Messages } from "./en.ts";

/** Reset-only string picker. Resolve language on the server; no runtime catalogs. */
export type ResetCopy={ [K in "account"|"forgotTitle"|"forgotIntro"|"forgotCta"|"resetRequested"|"resetTitle"|"resetIntro"|"resetCodeLabel"|"newPassword"|"resetCta"|"resetDone"|"resetInvalid"|"resetRequestAgain"|"email"|"emailRequired"|"passwordTooShort"|"passwordHint"|"submitting"|"signInCta"|"mailDeferred"|"rateLimited"|"offline"|"genericFailure"]:string };
export const resetCatalogKeys={
  "account": "flowResetAccount",
  "forgotTitle": "flowResetForgotTitle",
  "forgotIntro": "flowResetForgotIntro",
  "forgotCta": "flowResetForgotCta",
  "resetRequested": "flowResetResetRequested",
  "resetTitle": "flowResetResetTitle",
  "resetIntro": "flowResetResetIntro",
  "resetCodeLabel": "flowResetResetCodeLabel",
  "newPassword": "flowResetNewPassword",
  "resetCta": "flowResetResetCta",
  "resetDone": "flowResetResetDone",
  "resetInvalid": "flowResetResetInvalid",
  "resetRequestAgain": "flowResetResetRequestAgain",
  "email": "flowResetEmail",
  "emailRequired": "flowResetEmailRequired",
  "passwordTooShort": "flowResetPasswordTooShort",
  "passwordHint": "flowResetPasswordHint",
  "submitting": "flowResetSubmitting",
  "signInCta": "flowResetSignInCta",
  "mailDeferred": "flowResetMailDeferred",
  "rateLimited": "flowResetRateLimited",
  "offline": "flowResetOffline",
  "genericFailure": "flowResetGenericFailure"
} as const satisfies Record<keyof ResetCopy,keyof Messages>;
export function resetCopy(messages:Pick<Messages,typeof resetCatalogKeys[keyof typeof resetCatalogKeys]>):ResetCopy {
  return Object.fromEntries(Object.entries(resetCatalogKeys).map(([key,catalogKey])=>[key,messages[catalogKey]])) as ResetCopy;
}
