/**
 * Euro as a person types it - "25", "25.5", "25,50", "1 000" - to whole cents,
 * or null when it is not a plain positive amount with at most two decimals.
 * The server decides whether the amount is enough; this only reads it.
 */
export function euroToMinor(text:string):number|null {
  const match=text.trim().replace(/\s/g,"").match(/^(\d{1,7})(?:[.,](\d{1,2}))?$/);
  if(!match)return null;
  const minor=Number(match[1])*100+Number((match[2]??"").padEnd(2,"0"));
  return Number.isSafeInteger(minor)&&minor>0?minor:null;
}

/** Cents as euro for the Business flow, which is English. */
export const formatEuro=(minor:number)=>
  new Intl.NumberFormat("en",{style:"currency",currency:"EUR"}).format(minor/100);
