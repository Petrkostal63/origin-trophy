import type { Messages } from "./en.ts";

/** Pure auth-only picker; callers resolve language on the server. No catalogs
 * or language inference in this module, and no legal/reset/Business migration. */
export type AuthCopy={ [K in "signIn"|"signUp"|"register"|"email"|"password"|"signInTitle"|"signInIntro"|"signUpTitle"|"signUpIntro"|"passwordHint"|"submitting"|"signInCta"|"signUpCta"|"haveAccount"|"noAccount"|"signUpAccepted"|"signUpNeutral"|"invalidCredentials"|"secondFactor"|"secondFactorHint"|"secondFactorWanted"|"emailRequired"|"passwordRequired"|"passwordTooShort"|"credentialsRejected"|"genericFailure"|"rateLimited"|"offline"|"forgotPassword"|"mailDeferred"|"localeSaveFailed"|"continueAccount"|"retryLocaleSave"|"serviceUnavailable"|"signUpUnavailable"|"verificationMailDeferred"]:string };
export type CredentialCopy=Pick<AuthCopy,"emailRequired"|"passwordRequired"|"passwordTooShort">;
export type AuthErrorCopy=Pick<AuthCopy,"offline"|"rateLimited"|"invalidCredentials"|"credentialsRejected"|"mailDeferred"|"genericFailure"|"signUpUnavailable"|"verificationMailDeferred"> & {serviceUnavailable?:string;humanCheckFailed?:string};
export const authCatalogKeys={
  signIn: "flowAuthSignIn",
  signUp: "flowAuthSignUp",
  register: "flowAuthRegister",
  email: "flowAuthEmail",
  password: "flowAuthPassword",
  signInTitle: "flowAuthSignInTitle",
  signInIntro: "flowAuthSignInIntro",
  signUpTitle: "flowAuthSignUpTitle",
  signUpIntro: "flowAuthSignUpIntro",
  passwordHint: "flowAuthPasswordHint",
  submitting: "flowAuthSubmitting",
  signInCta: "flowAuthSignInCta",
  signUpCta: "flowAuthSignUpCta",
  haveAccount: "flowAuthHaveAccount",
  noAccount: "flowAuthNoAccount",
  signUpAccepted: "flowAuthSignUpAccepted",
  signUpNeutral: "flowAuthSignUpNeutral",
  invalidCredentials: "flowAuthInvalidCredentials",
  secondFactor: "flowAuthSecondFactor",
  secondFactorHint: "flowAuthSecondFactorHint",
  secondFactorWanted: "flowAuthSecondFactorWanted",
  emailRequired: "flowAuthEmailRequired",
  passwordRequired: "flowAuthPasswordRequired",
  passwordTooShort: "flowAuthPasswordTooShort",
  credentialsRejected: "flowAuthCredentialsRejected",
  genericFailure: "flowAuthGenericFailure",
  rateLimited: "flowAuthRateLimited",
  offline: "flowAuthOffline",
  forgotPassword: "flowAuthForgotPassword",
  mailDeferred: "flowAuthMailDeferred",
  localeSaveFailed: "flowAuthLocaleSaveFailed",
  continueAccount: "flowAuthContinueAccount",
  retryLocaleSave: "flowAuthRetryLocaleSave",
  serviceUnavailable: "flowAuthServiceUnavailable",
  signUpUnavailable: "flowAuthSignUpUnavailable",
  verificationMailDeferred: "flowAuthVerificationMailDeferred",
} as const satisfies Record<keyof AuthCopy,keyof Messages>;
export function authCopy(messages:Pick<Messages,typeof authCatalogKeys[keyof typeof authCatalogKeys]>):AuthCopy {
  return Object.fromEntries(Object.entries(authCatalogKeys).map(([key,catalogKey])=>[key,messages[catalogKey]])) as AuthCopy;
}
