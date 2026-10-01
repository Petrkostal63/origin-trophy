import { z } from "zod";
import { emailSchema } from "./password.ts";
import type { SealedEnvelope } from "./secret-protector.ts";

/**
 * What a person may type into the one login field.
 *
 * Almost every account is an email address. The two operational accounts -
 * `admin-origin` and `guest` - have no mailbox and sign in by name, so the field
 * accepts either. Which one it is decides only which column is matched: it never
 * changes how much work a rejection costs or what it says, so the form cannot be
 * used to ask whether an address or a name exists.
 *
 * A name is deliberately narrow - lowercase letters, digits and inner hyphens -
 * so it can never be mistaken for an address, and so a value that looks like one
 * kind cannot be matched as the other.
 */
export const usernameSchema=z.string().trim().toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,30})[a-z0-9]$/,"Invalid username");

export type LoginIdentifier={kind:"email";value:string}|{kind:"username";value:string};

export function readLoginIdentifier(value:unknown):LoginIdentifier|null {
  if(typeof value!=="string")return null;
  const trimmed=value.trim();
  if(trimmed.includes("@")) {
    const parsed=emailSchema.safeParse(trimmed);
    return parsed.success?{kind:"email",value:parsed.data}:null;
  }
  const parsed=usernameSchema.safeParse(trimmed);
  return parsed.success?{kind:"username",value:parsed.data}:null;
}

/**
 * Reads a sealed envelope back out of the single column it is stored in.
 *
 * Returns a shape that cannot decrypt rather than throwing on anything
 * malformed, so a corrupt row fails closed at the point of use instead of
 * turning a sign-in into a 500.
 */
export function readSealedSecret(stored:string):SealedEnvelope {
  try {
    const parsed=JSON.parse(stored) as Partial<SealedEnvelope>;
    if(typeof parsed?.version==="string"&&typeof parsed?.keyId==="string"
      &&typeof parsed?.nonce==="string"&&typeof parsed?.ciphertext==="string")
      return parsed as SealedEnvelope;
  } catch { /* fall through to the envelope that cannot open */ }
  return {version:"",keyId:"",nonce:"",ciphertext:""};
}
