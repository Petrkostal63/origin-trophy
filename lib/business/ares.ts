/**
 * The Czech business register (ARES) lookup behind the application form's
 * autofill (founder request, 2026-10-18): a Czech applicant types the IČO and
 * the legal name and registered address are filled in from the state register.
 *
 * It only ever FILLS EMPTY FIELDS the person can still edit, and it decides
 * nothing: the reviewer still checks every application. A company ARES lists as
 * dissolved is reported as such so the person (and later the reviewer) sees it.
 */
export const ARES_URL="https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/";

export type AresCompany={ico:string;legalName:string;address:string|null;dic:string|null;founded:string|null;dissolved:boolean};
export type AresResult={status:"found";company:AresCompany}|{status:"not_found"}|{status:"unavailable"};

/** An IČO: eight digits whose last is the register's mod-11 check digit. */
export function isCzechIco(value:string):boolean {
  if(!/^\d{8}$/.test(value))return false;
  const sum=[...value.slice(0,7)].reduce((total,digit,index)=>total+Number(digit)*(8-index),0);
  const check=(11-(sum%11))%10;
  return check===Number(value[7]);
}

/** Spaces and other separators people type are dropped; anything else is not an IČO. */
export function normalizeIco(value:string):string {
  return value.replace(/[\s.-]/g,"");
}

const text=(value:unknown,max:number):string|null=>
  typeof value==="string"&&value.trim()?value.trim().slice(0,max):null;

/** The fields the form uses, read defensively from ARES's JSON. */
export function parseAres(json:unknown,ico:string):AresCompany|null {
  if(!json||typeof json!=="object")return null;
  const record=json as Record<string,unknown>;
  const legalName=text(record.obchodniJmeno,200);
  if(record.ico!==ico||!legalName)return null;
  const seat=record.sidlo&&typeof record.sidlo==="object"?record.sidlo as Record<string,unknown>:{};
  return {ico,legalName,address:text(seat.textovaAdresa,300),dic:text(record.dic,20),
    founded:text(record.datumVzniku,10),dissolved:typeof record.datumZaniku==="string"&&record.datumZaniku.length>0};
}

type Fetch=(input:string,init:RequestInit)=>Promise<Response>;

export async function lookupAres(ico:string,fetcher:Fetch=fetch):Promise<AresResult> {
  if(!isCzechIco(ico))return {status:"not_found"};
  try {
    const response=await fetcher(ARES_URL+ico,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000)});
    if(response.status===404||response.status===400)return {status:"not_found"};
    if(!response.ok)return {status:"unavailable"};
    const company=parseAres(await response.json(),ico);
    return company?{status:"found",company}:{status:"not_found"};
  } catch { return {status:"unavailable"}; }
}

/** The statistical register (ARES RES): the company's employee-count category, as the CZSO code. */
export const ARES_RES_URL="https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty-res/";

/**
 * The CZSO employee category code (e.g. "330" = 250-499 employees, "510" =
 * 10,000+), or null when the register has none or does not answer.
 */
export async function lookupAresSize(ico:string,fetcher:Fetch=fetch):Promise<number|null> {
  if(!isCzechIco(ico))return null;
  try {
    const response=await fetcher(ARES_RES_URL+ico,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000)});
    if(!response.ok)return null;
    const body=await response.json() as {zaznamy?:{statistickeUdaje?:{kategoriePoctuPracovniku?:unknown}}[]};
    const code=Number(body.zaznamy?.[0]?.statistickeUdaje?.kategoriePoctuPracovniku);
    return Number.isInteger(code)&&code>0?code:null;
  } catch { return null; }
}

/** 250 employees or more (CZSO codes 330 and up): a company well known enough to be impersonated. */
export const isLargeCompany=(code:number|null)=>code!==null&&code>=330;
