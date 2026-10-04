import type { BoardRow } from "../preseason/rules.ts";

export type PublicBusinessBoard={state:"ready"|"unavailable";rows:readonly BoardRow[]};
export type SupportRecipient={state:"ready";company:BoardRow}|{state:"unavailable"}|{state:"not_found"};
/** Read the same persisted Business board as the profile. Never query a private
 * company, participant, or URL-supplied recipient as an alternative. */
export function resolveSupportRecipient(board:PublicBusinessBoard,slug:string):SupportRecipient {
  if(board.state==="unavailable")return {state:"unavailable"};
  const company=board.rows.find(row=>row.slug===slug);
  return company?{state:"ready",company}:{state:"not_found"};
}
export const companyProfilePath=(slug:string)=>`/companies/${encodeURIComponent(slug)}` as const;
export const companySupportPath=(slug:string)=>`/companies/${encodeURIComponent(slug)}/support` as const;
